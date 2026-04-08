const nunjucks = require('nunjucks');
const fs = require('fs');
const core = require('@actions/core');
const path = require('path');

/**
 * Renders sonar-project.properties from template using provided sonarHost and action inputs.
 * @param {string} sonarHost - The SonarQube host URL to use in the template.
 * @param {string} sonarToken - The SonarQube token.
 * @param {string} projectName - The project name.
 * @param {string} projectKey - The project key.
 * @param {string} outputDir - Optional output directory for the properties file.
 */
module.exports = function(sonarHost, sonarToken, projectName, projectKey, outputDir = '.') {
  // Gather inputs/environment variables
  const context = {
    sonarProjectKey: projectKey,
    sonarProjectName: projectName,
    sonarHostUrl: sonarHost,
    sonarToken: sonarToken,
    sonarCommunityEdition: 'true',
    repositoryLanguage: core.getInput('repository-language'),
    artifactVersion: core.getInput('sonar-project-version'),
    commitSha: core.getInput('commit-sha'),
    projectUrl: process.env.GITHUB_SERVER_URL + '/' + process.env.GITHUB_REPOSITORY,
    sourceEncoding: core.getInput('sonar-source-encoding'),
    testsPathRegex: core.getInput('test-location-regex'),
    githubRefName: process.env.GITHUB_REF_NAME,
    githubHeadRef: process.env.GITHUB_HEAD_REF,
    githubBaseRef: process.env.GITHUB_BASE_REF,
    defaultBranch: process.env.DEFAULT_BRANCH || 'main',
    sonarExtraConfig: core.getInput('sonar-extra-config'),
    logLevel: process.env.LOG_LEVEL || 'INFO',
    sonarVerbose: process.env.RUNNER_DEBUG === '1' ? 'true' : 'false',
  };

  nunjucks.configure({ autoescape: false });
  const templateBase = process.env.GITHUB_ACTION_PATH || path.join(__dirname, '..');
  const templatePath = path.join(templateBase, 'dist\\sonar-project.properties.j2');
  const template = fs.readFileSync(templatePath, 'utf8');
  const output = nunjucks.renderString(template, context)
    .split('\n')
    .map(line => line.trimStart())
    .filter(line => line.length > 0)
    .join('\n');

  const outputFilePath = path.join(outputDir, 'sonar-project.properties');
  fs.writeFileSync(outputFilePath, output);
  console.log('\n--- \x1b[36msonar-project.properties\x1b[0m content ---');
  console.log(fs.readFileSync(outputFilePath, 'utf8'));
};
