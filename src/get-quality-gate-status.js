import { error as _error } from '@actions/core';
import { get } from 'https';

/**
 * Fetches the SonarQube quality gate status for a given project.
 * Uses SONAR_HOST_URL and SONAR_TOKEN env vars if not provided.
 */
export default async function getQualityGateStatus(sonarHost, projectKey, token) {
  sonarHost = sonarHost || process.env.SONAR_HOST_URL;
  token = token || process.env.SONAR_TOKEN;

  const cleanHost = sonarHost.replace(/\/$/, '');
  console.log(`Fetching quality gate status from: ${cleanHost}`);
  const url = `${cleanHost}/api/qualitygates/project_status?projectKey=${encodeURIComponent(projectKey)}`;
  const options = token
    ? { headers: { Authorization: 'Basic ' + Buffer.from(token + ':').toString('base64') } }
    : {};

  return new Promise((resolve, reject) => {
    const req = get(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode !== 200) {
          _error(`SonarQube API returned status ${res.statusCode}`);
          _error(`Response body:\n${data}`);
          return reject(new Error(`Failed to fetch quality gate status: ${res.statusCode}`));
        }
        try {
          const json = JSON.parse(data);
          resolve(json);
        } catch (e) {
          _error('Failed to parse SonarQube API response as JSON.');
          _error(`Raw response:\n${data}`);
          reject(e);
        }
      });
    });

    // Add timeout (e.g., 5 seconds)
    req.setTimeout(5000, () => {
      req.destroy();
      reject(new Error('Request to SonarQube API timed out'));
    });
  });
}
