export const servicesConfig = () => ({
  triageService: {
    url: process.env.TRIAGE_SERVICE_URL || 'http://localhost:3001',
  },
  routeService: {
    url: process.env.ROUTE_SERVICE_URL || 'http://localhost:3002',
  },
});