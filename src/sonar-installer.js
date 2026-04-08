import { execSync } from 'child_process';
import { info, setFailed } from '@actions/core';

export function installSonarScanner(language) {
  try {
    if (language === 'typescript') {
      info('Installing sonar-scanner via npm...');
      execSync('npm install -g sonar-scanner', { stdio: 'inherit' });
    } else if (language === 'dotnet') {
      let alreadyInstalled = false;
      try {
        const output = execSync('dotnet tool list -g', { encoding: 'utf-8' });
        if (output.includes('dotnet-sonarscanner')) {
          alreadyInstalled = true;
        }
      } catch {
        // Ignore errors, will try to install below
      }
      if (!alreadyInstalled) {
        info('Installing dotnet-sonarscanner...');
        execSync('dotnet tool install --global dotnet-sonarscanner', { stdio: 'inherit' });
      }
      process.env.PATH = `${process.env.PATH};${process.env.HOME}/.dotnet/tools`;
    } else {
      info('Language not recognized or not supported for automatic SonarQube scanner installation.');
    }
  } catch (err) {
    setFailed(`Failed to install SonarQube scanner: ${err.message}`);
    throw err;
  }
}
