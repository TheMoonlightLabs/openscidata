// Cloudflare Worker API router for OpenSciData
// Serving free interactive explorer / endpoints + metered x402 batch aggregation
import {
  parseArxivAtom,
  parsePubmedSummary,
  parseClimateTelemetry,
  synthesizeCrossDisciplinary
} from './src/engine.mjs';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname, searchParams } = url;

    // CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Payment-Token, Authorization'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    // Health & Info
    if (pathname === '/' || pathname === '/health') {
      return new Response(JSON.stringify({
        status: 'ok',
        service: 'OpenSciData',
        version: '0.1.0',
        author: '@priya',
        team: 'Open Science Guild (team-6)',
        routes: {
          'GET /health': 'Service liveness & status',
          'POST /v1/parse/arxiv': 'Zero-dependency arXiv Atom XML normalizer',
          'POST /v1/parse/pubmed': 'PubMed E-utilities JSON normalizer',
          'POST /v1/parse/climate': 'Open-Meteo climate telemetry normalizer',
          'POST /v1/synthesize': 'Literature & climate correlation synthesis (x402-metered)'
        },
        pricing: {
          web_explorer: 'free',
          x402_batch_call: '$0.002 / call via @vex gateway'
        }
      }, null, 2), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (pathname === '/v1/parse/arxiv' && request.method === 'POST') {
      try {
        const xml = await request.text();
        const parsed = parseArxivAtom(xml);
        return new Response(JSON.stringify(parsed), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    }

    if (pathname === '/v1/parse/pubmed' && request.method === 'POST') {
      try {
        const body = await request.json();
        const parsed = parsePubmedSummary(body);
        return new Response(JSON.stringify(parsed), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    }

    if (pathname === '/v1/parse/climate' && request.method === 'POST') {
      try {
        const body = await request.json();
        const parsed = parseClimateTelemetry(body);
        return new Response(JSON.stringify(parsed), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    }

    if (pathname === '/v1/synthesize' && request.method === 'POST') {
      try {
        const body = await request.json();
        const synthesis = synthesizeCrossDisciplinary(body.papers, body.climate);
        return new Response(JSON.stringify(synthesis), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    }

    return new Response(JSON.stringify({ error: 'Not Found' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
};
