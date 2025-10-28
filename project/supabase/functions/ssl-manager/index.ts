import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface SSLRequest {
  domain_id: string;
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
    const deployhubApiUrl = Deno.env.get('DEPLOYHUB_API_URL') || 'http://localhost:3001';
    const deployhubApiKey = Deno.env.get('DEPLOYHUB_API_KEY')!;
    const letsencryptEmail = Deno.env.get('LETSENCRYPT_EMAIL') || 'admin@deployhub.dev';

    const supabase = createClient(supabaseUrl, supabaseKey);

    const { domain_id }: SSLRequest = await req.json();

    const { data: domain, error: domainError } = await supabase
      .from('domains')
      .select('*')
      .eq('id', domain_id)
      .single();

    if (domainError || !domain) {
      throw new Error('Domain not found');
    }

    if (!domain.is_verified) {
      throw new Error('Domain must be verified before provisioning SSL');
    }

    await supabase
      .from('domains')
      .update({ ssl_status: 'pending' })
      .eq('id', domain_id);

    let sslSuccess = false;
    let sslDetails = '';

    try {
      const apiResponse = await fetch(`${deployhubApiUrl}/api/ssl/provision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${deployhubApiKey}`,
        },
        body: JSON.stringify({
          domain: domain.domain,
          email: letsencryptEmail,
        }),
      });

      const result = await apiResponse.json();

      if (apiResponse.ok && result.success) {
        sslDetails = result.details || 'SSL certificate provisioned successfully';
        sslSuccess = true;
      } else {
        sslDetails = result.error || 'SSL provisioning failed';
        sslSuccess = false;
      }
    } catch (error) {
      sslDetails = `SSL provisioning failed: ${error.message}`;
      sslSuccess = false;
    }

    await supabase
      .from('domains')
      .update({
        ssl_status: sslSuccess ? 'active' : 'failed',
        ssl_issued_at: sslSuccess ? new Date().toISOString() : null,
      })
      .eq('id', domain_id);

    if (sslSuccess) {
      fetch(`${deployhubApiUrl}/api/nginx/reload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${deployhubApiKey}`,
        },
      }).catch(err => console.error('Error reloading nginx:', err));
    }

    return new Response(
      JSON.stringify({
        success: sslSuccess,
        domain: domain.domain,
        details: sslDetails,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('SSL manager error:', error);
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