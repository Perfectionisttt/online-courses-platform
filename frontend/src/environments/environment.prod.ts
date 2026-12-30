/**
 * Production (MonsterASP single site): relative '/api' works when the Angular
 * files live in the API's wwwroot on the SAME domain. If the API moves to a
 * subdomain, change this to e.g. 'https://api.yourdomain.com/api' and rebuild.
 */
export const environment = { production: true, apiUrl: '/api' };
