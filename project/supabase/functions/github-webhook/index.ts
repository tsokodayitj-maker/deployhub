import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { crypto } from "https://deno.land/std@0.177.0/crypto/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, X-Hub-Signature-256, X-GitHub-Event",
};

async function verifyGitHubSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    
    const signatureBuffer = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(payload)
    );
    
    const hashArray = Array.from(new Uint8Array(signatureBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    const expectedSignature = `sha256=${hashHex}`;
    
    return signature === expectedSignature;
  } catch (error) {
    console.error('Error verifying signature:', error);
    return false;
  }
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

    const event = req.headers.get('X-GitHub-Event');
    const signature = req.headers.get('X-Hub-Signature-256');
    const payloadText = await req.text();
    const payload = JSON.parse(payloadText);

    if (event === 'ping') {
      return new Response(
        JSON.stringify({ message: 'Webhook configured successfully' }),
        {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    if (event !== 'push') {
      return new Response(
        JSON.stringify({ message: 'Event ignored' }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    const repoFullName = payload.repository.full_name;
    const branch = payload.ref.replace('refs/heads/', '');
    const commitSha = payload.after;
    const commitMessage = payload.head_commit?.message || 'No message';

    const { data: projects, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('github_repo_name', repoFullName)
      .eq('branch', branch);

    if (projectError) {
      throw projectError;
    }

    if (!projects || projects.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No matching project found' }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    const deploymentsCreated = [];

    for (const project of projects) {
      const { data: deployment, error: deployError } = await supabase
        .from('deployments')
        .insert({
          project_id: project.id,
          commit_sha: commitSha,
          commit_message: commitMessage,
          branch: branch,
          status: 'pending',
          started_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (deployError) {
        console.error('Error creating deployment:', deployError);
        continue;
      }

      deploymentsCreated.push(deployment);

      const deploymentUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/deploy-worker`;
      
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
    }

    return new Response(
      JSON.stringify({
        message: 'Deployments triggered',
        deployments: deploymentsCreated,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error processing webhook:', error);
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