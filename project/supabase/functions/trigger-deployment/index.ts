import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface TriggerRequest {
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
    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('Missing authorization header');
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    const { project_id }: TriggerRequest = await req.json();

    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', project_id)
      .eq('user_id', user.id)
      .single();

    if (projectError || !project) {
      throw new Error('Project not found or access denied');
    }

    const commitSha = `manual-${Date.now()}`;
    const commitMessage = 'Manual deployment triggered';

    const { data: deployment, error: deployError } = await supabase
      .from('deployments')
      .insert({
        project_id: project.id,
        commit_sha: commitSha,
        commit_message: commitMessage,
        branch: project.branch,
        status: 'pending',
        started_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (deployError) {
      throw deployError;
    }

    const deploymentUrl = `${supabaseUrl}/functions/v1/deploy-worker`;
    
    fetch(deploymentUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${supabaseKey}`,
      },
      body: JSON.stringify({
        deployment_id: deployment.id,
        project_id: project.id,
      }),
    }).catch(err => console.error('Error triggering deployment:', err));

    return new Response(
      JSON.stringify({
        message: 'Deployment triggered',
        deployment_id: deployment.id,
        project_name: project.name,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Trigger deployment error:', error);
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