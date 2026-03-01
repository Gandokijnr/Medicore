import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Create Supabase admin client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // Run the subscription status check function
    const { data, error } = await supabase.rpc("check_subscription_status");

    if (error) {
      throw new Error(`Failed to check subscription status: ${error.message}`);
    }

    const results = data || [];
    const priceReversions = results.filter(
      (r: any) => r.action_taken === "price_reverted_to_standard"
    );
    const suspensions = results.filter(
      (r: any) => r.action_taken === "suspended_for_non_payment"
    );

    console.log(
      `Subscription check completed: ${priceReversions.length} price reversions, ${suspensions.length} suspensions`
    );

    return new Response(
      JSON.stringify({
        success: true,
        timestamp: new Date().toISOString(),
        price_reversions: priceReversions.length,
        suspensions: suspensions.length,
        details: results,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error in subscription-check function:", error);

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
