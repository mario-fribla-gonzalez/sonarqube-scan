import { execSync } from 'child_process';
import { error as _error, getInput, info, warning, setFailed } from '@actions/core';
import getQualityGateStatus from './get-quality-gate-status.js';
import { fetchServerCertificate, importCertToJavaTruststore, importCertToDotnetTrust } from './insecure-connection.js';
import { installSonarScanner } from './sonar-installer.js';
import fs from 'fs';

// Permitir conexiones HTTPS inseguras si la variable de ambiente está activada
if (process.env.SONAR_ALLOW_INSECURE === 'true') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

function withTimeout(promise, ms, errorMessage) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(errorMessage)), ms))
  ]);
}

function findSlnFile(dir) {
  const files = fs.readdirSync(dir, { withFileTypes: true });
  for (const file of files) {
    if (file.isFile() && file.name.endsWith('.sln')) {
      return `${dir}/${file.name}`;
    }
    if (file.isDirectory() && !file.name.startsWith('.')) {
      const found = findSlnFile(`${dir}/${file.name}`);
      if (found) return found;
    }
  }
  return null;
}

async function run() {
  const sonarHost = getInput('sonar-host-url');
  const sonarToken = getInput('sonar-token');
  // Debug: Show sonarToken length (do not print the token itself)
  info(`sonarToken length: ${sonarToken ? sonarToken.length : 0}`);
  const projectName = getInput('sonar-project-name');
  const projectKey = getInput('sonar-project-key');
  const language = getInput('language');
  let sonarError = null;

  if (!sonarHost && !process.env.SONAR_HOST_URL) {
    setFailed('Missing required input: sonar-host-url or SONAR_HOST_URL environment variable');
    return;
  }
  if (!sonarToken && !process.env.SONAR_TOKEN) {
    setFailed('Missing required input: sonar-token or SONAR_TOKEN environment variable');
    return;
  }
  if (!projectName) {
    setFailed('Missing required input: sonar-project-name');
    return;
  }
  if (!projectKey) {
    setFailed('Missing required input: sonar-project-key');
    return;
  }

  // Install SonarQube scanner if needed
  installSonarScanner(language);

  try {
    if (process.env.SONAR_ALLOW_INSECURE === 'true') {
      // Await the certificate fetch before importing
      await fetchServerCertificate(sonarHost || process.env.SONAR_HOST_URL, 'sonarqube.crt');
      importCertToJavaTruststore('sonarqube.crt');
      if (language === 'dotnet') {
        importCertToDotnetTrust('sonarqube.crt');
      }
    }
    if (language === 'dotnet') {
      // Use dotnet-sonarscanner for .NET projects
      const verboseFlag = process.env.RUNNER_DEBUG === '1' ? `/d:sonar.verbose=true ` : '';
      const sonarExclusions = getInput('sonar-exclusions') || '.git/**,.sonar/**,coverage/**,**/bin/**,**/obj/**,release/**';
      const sonarCoverageExclusions = getInput('sonar-coverage-exclusions') || '**/Program.cs,**/Startup.cs,**/*.[Tt]est*/**,**/*.[Tt]ests/**';
      const sourceEncoding = getInput('sonar-source-encoding') || 'UTF-8';

      execSync(
        `dotnet sonarscanner begin `
        + `/n:"${projectName}" `
        + `/k:"${projectKey}" `
        + `/d:sonar.host.url="${sonarHost || process.env.SONAR_HOST_URL}" `
        + `/d:sonar.login="${sonarToken || process.env.SONAR_TOKEN}" `
        + `/d:sonar.sourceEncoding="${sourceEncoding}" `
        + `/d:sonar.projectBaseDir="${process.cwd()}" `
        + `/d:sonar.exclusions="${sonarExclusions}" `
        + `/d:sonar.cs.opencover.reportsPaths=.sonar/coverage/**/coverage*.xml `
        //+ `/d:sonar.dependencyCheck.htmlReportPath=.sonar/dependency-check/dependency-check-report.html `
        //+ `/d:sonar.dependencyCheck.jsonReportPath=.sonar/dependency-check/dependency-check-report.json `
        + `/d:sonar.dotnet.excludeTestProjects=false `
        + `/d:sonar.coverage.exclusions="${sonarCoverageExclusions}" `
        + verboseFlag, {
          stdio: 'inherit',
          timeout: 600000
        }
      );
      let slnFile = findSlnFile(process.cwd());
      if (!slnFile) {
        setFailed('No .sln file found in the workspace.');
        return;
      }
      execSync(`dotnet build "${slnFile}"`, { stdio: 'inherit', timeout: 600000 });
      execSync(
        `dotnet sonarscanner end /d:sonar.login="${sonarToken || process.env.SONAR_TOKEN}"`,
        { stdio: 'inherit', timeout: 600000 }
      );
    } else {
      // Render sonar-project.properties
      require('./render-template.js')(sonarHost, sonarToken, projectName, projectKey);
      // Use generic sonar-scanner for other languages
      execSync('sonar-scanner', {
        stdio: 'inherit',
        timeout: 600000,
        env: {
          ...process.env,
          SONAR_HOST_URL: process.env.SONAR_HOST_URL,
          SONAR_TOKEN: process.env.SONAR_TOKEN,
        }
      });
    }
  } catch (error) {
    sonarError = error;
    if (error.status !== undefined) {
      info(`sonar-scanner exited with code: ${error.status}`);
    }
    info(`sonar-scanner error: ${error.message}`);
  }

  try {
    const result = await withTimeout(
      getQualityGateStatus(sonarHost, projectKey, sonarToken),
      5000,
      'SonarQube API call timed out'
    );
    info('SonarQube Quality Gate Status:');
    if (result?.projectStatus) {
      info(`Overall Status: ${result.projectStatus.status}`);
      const errorMessages = [];
      if (Array.isArray(result.projectStatus.conditions)) {
        for (const cond of result.projectStatus.conditions) {
          const metricKeyCap = cond.metricKey
            .replace(/_/g, ' ')
            .replace(/^\w/, c => c.toUpperCase());
          const msg = `${metricKeyCap}: actual=${cond.actualValue} ${cond.comparator} threshold=${cond.errorThreshold}`;
          if (cond.status === 'ERROR') {
            errorMessages.push(msg);
          } else {
            info(msg);
          }
        }
      }
      // Show period before failing
      if (result.projectStatus.period) {
        info(
          `Period: last ${result.projectStatus.period.parameter} days ` +
          `(since ${result.projectStatus.period.date})`
        );
      }
      if (errorMessages.length > 0) {
        const errorText = 'Quality Gate Errors:\n' + errorMessages.map(m => `- ${m}`).join('\n');
        setFailed(errorText);
      }
    } else {
      info(JSON.stringify(result, null, 2));
    }
  } catch (apiError) {
    const message = `Error fetching SonarQube results: ${apiError.message}`;
    if (sonarError) {
      setFailed(message);
    } else {
      warning(message);
    }
  }
}

run();
