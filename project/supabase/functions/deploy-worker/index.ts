import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface DeployRequest {
  deployment_id: string;
  project_id: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const deployhubApiUrl = Deno.env.get('DEPLOYHUB_API_URL') || 'http://213.199.40.251:3001';
    const deployhubApiKey = Deno.env.get('DEPLOYHUB_API_KEY') || '7d1fa35a036a041e215f256496aff5122c87cbfc2559b478a2cde118bea8b9f51598ac449b307cb343483586425cece3';

    const supabase = createClient(supabaseUrl, supabaseKey);

    const { deployment_id, project_id }: DeployRequest = await req.json();

    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', project_id)
      .single();

    if (projectError || !project) {
      throw new Error('Project not found');
    }

    const { data: deployment, error: deploymentError } = await supabase
      .from('deployments')
      .select('*')
      .eq('id', deployment_id)
      .single();

    if (deploymentError || !deployment) {
      throw new Error('Deployment not found');
    }

    const { data: envVars } = await supabase
      .from('environment_variables')
      .select('*')
      .eq('project_id', project_id);

    await supabase
      .from('deployments')
      .update({ status: 'building' })
      .eq('id', deployment_id);

    let buildLogs = '';
    let buildSuccess = false;
    const startTime = Date.now();

    try {
      const apiResponse = await fetch(`${deployhubApiUrl}/deploy/${project.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${deployhubApiKey}`,
        },
        body: JSON.stringify({
          projectId: project.id,
          projectName: project.name,
          subdomain: project.subdomain,
          repoUrl: project.github_repo_url,
          branch: deployment.branch,
          commitSha: deployment.commit_sha,
          buildCommand: project.build_command,
          installCommand: project.install_command,
          outputDirectory: project.output_directory,
          envVars: envVars || [],
        }),
      });

      const result = await apiResponse.json();

      if (apiResponse.ok && result.success) {
        buildLogs = result.logs || 'Deployment completed successfully';
        buildSuccess = true;
      } else {
        buildLogs = result.error || 'Deployment failed';
        buildSuccess = false;
      }
    } catch (error) {
      buildLogs = `API Error: ${error.message}`;
      buildSuccess = false;
    }

    const buildTime = Math.floor((Date.now() - startTime) / 1000);
    const deployUrl = `https://${project.subdomain}.deployhub.dev`;

    await supabase
      .from('deployments')
      .update({
        status: buildSuccess ? 'success' : 'failed',
        build_logs: buildLogs,
        deploy_url: buildSuccess ? deployUrl : null,
        build_time: buildTime,
        completed_at: new Date().toISOString(),
      })
      .eq('id', deployment_id);

    if (buildSuccess) {
      fetch(`${deployhubApiUrl}/nginx/reload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${deployhubApiKey}`,
        },
      }).catch(err => console.error('Error reloading nginx:', err));
    }

    return new Response(
      JSON.stringify({
        success: buildSuccess,
        deployment_id,
        build_time: buildTime,
        deploy_url: buildSuccess ? deployUrl : null,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Deployment error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
