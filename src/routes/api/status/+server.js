/**
 * Status endpoint - Check if the hub is ready to receive messages
 */

import { json } from '@sveltejs/kit';
import { competitionHub } from '$lib/server/competition-hub.js';
import { sseBroker } from '$lib/server/sse-broker.js';

export async function GET() {
  const state = competitionHub.getState();
  const activeClients = sseBroker.getActiveClientCount();
  const hubMetrics = competitionHub.getMetrics();
  
  return json({
    status: 'ready',
    message: 'Competition Hub is ready to receive OWLCMS messages',
    ready: true,
    hasCompetitionData: !!state,
    endpoints: {
      owlcms: {
        websocket: { path: '/ws', protocol: 'WebSocket' },
        database: { path: '/database', methods: ['POST'] },
        configUpload: { path: '/config', methods: ['POST'] }
      },
      api: {
        clientLog: { path: '/api/client-log', methods: ['POST'] },
        clientStream: { path: '/api/client-stream', methods: ['GET'] },
        config: { path: '/api/config', methods: ['GET', 'POST'] },
        generatePdf: { path: '/api/generate-pdf', methods: ['GET'] },
        health: { path: '/api/health', methods: ['GET'] },
        pluginAction: { path: '/api/plugin-action', methods: ['GET', 'POST'] },
        refresh: { path: '/api/refresh', methods: ['GET', 'POST'] },
        scoreboard: { path: '/api/scoreboard', methods: ['GET', 'POST'] },
        status: { path: '/api/status', methods: ['GET'] },
        testAthleteGetters: { path: '/api/test-athlete-getters', methods: ['GET'] },
        celebrationsMedia: {
          path: '/api/celebrations-media/:source/:clip',
          methods: ['GET']
        }
      }
    },
    metrics: {
      activeClients,
      messagesReceived: hubMetrics.messagesReceived,
      messagesBroadcast: hubMetrics.messagesBroadcast
    },
    timestamp: new Date().toISOString()
  });
}
