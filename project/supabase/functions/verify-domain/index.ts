import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface VerifyRequest {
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
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { domain_id }: VerifyRequest = await req.json();

    const { data: domain, error: domainError } = await supabase
      .from('domains')
      .select('*')
      .eq('id', domain_id)
      .single();

    if (domainError || !domain) {
      throw new Error('Domain not found');
    }

    let isVerified = false;
    let verificationDetails = '';

    try {
      const txtRecord = await verifyTxtRecord(domain.domain, domain.verification_token);
      verificationDetails += `TXT Record Check: ${txtRecord ? 'PASSED' : 'FAILED'}\n`;
      
      const aRecord = await verifyARecord(domain.domain);
      verificationDetails += `A Record Check: ${aRecord ? 'PASSED' : 'FAILED'}\n`;
      
      isVerified = txtRecord && aRecord;
    } catch (error) {
      verificationDetails += `Error: ${error.message}\n`;
      isVerified = false;
    }

    await supabase
      .from('domains')
      .update({ is_verified: isVerified })
      .eq('id', domain_id);

    if (isVerified) {
      const sslUrl = `${supabaseUrl}/functions/v1/ssl-manager`;
      fetch(sslUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({ domain_id }),
      }).catch(err => console.error('Error provisioning SSL:', err));

      const nginxUrl = `${supabaseUrl}/functions/v1/nginx-config`;
      fetch(nginxUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({ domain_id }),
      }).catch(err => console.error('Error updating nginx:', err));
    }

    return new Response(
      JSON.stringify({
        verified: isVerified,
        details: verificationDetails,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Domain verification error:', error);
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

async function verifyTxtRecord(domain: string, expectedToken: string): Promise<boolean> {
  try {
    const txtDomain = `_deployhub.${domain}`;
    const response = await fetch(`https://dns.google/resolve?name=${txtDomain}&type=TXT`);
    const data = await response.json();
    
    if (data.Answer) {
      for (const answer of data.Answer) {
        if (answer.type === 16) {
          const txtValue = answer.data.replace(/"/g, '');
          if (txtValue === expectedToken) {
            return true;
          }
        }
      }
    }
    return false;
  } catch (error) {
    console.error('TXT record verification error:', error);
    return false;
  }
}

async function verifyARecord(domain: string): Promise<boolean> {
  try {
    const response = await fetch(`https://dns.google/resolve?name=${domain}&type=A`);
    const data = await response.json();
    
    if (data.Answer && data.Answer.length > 0) {
      return true;
    }
    return false;
  } catch (error) {
    console.error('A record verification error:', error);
    return false;
  }
}