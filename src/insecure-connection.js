import tls from 'tls';
import fs from 'fs';
import { execSync } from 'child_process';

/**
 * Downloads the server certificate and saves it to a file.
 * @param {string} sonarHost - The SonarQube host URL
 * @param {string} outPath - Output path for the certificate file
 */
export function fetchServerCertificate(sonarHost, outPath = 'sonarqube.crt') {
  return new Promise((resolve, reject) => {
    const sonarUrl = new URL(sonarHost);
    const hostname = sonarUrl.hostname;
    const port = sonarUrl.port || 443;
    const socket = tls.connect(
      {
        host: hostname,
        port: port,
        servername: hostname,
        rejectUnauthorized: false,
      },
      () => {
        const cert = socket.getPeerCertificate();
        if (cert.raw) {
          const pem = `-----BEGIN CERTIFICATE-----\n${cert.raw.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----\n`;
          fs.writeFileSync(outPath, pem);
          console.log(`Certificate saved to ${outPath}`);
          resolve();
        } else {
          console.error('Could not retrieve certificate.');
          reject(new Error('Could not retrieve certificate.'));
        }
        socket.end();
      }
    );
    socket.on('error', (err) => {
      console.error('TLS connection error:', err.message);
      reject(err);
    });
  });
}

/**
 * Imports a certificate into the Java truststore.
 * @param {string} certPath - Path to the certificate file
 * @param {string} alias - Alias for the certificate
 * @param {string} javaHome - JAVA_HOME path
 */
export function importCertToJavaTruststore(certPath, alias = 'sonarqube', javaHome = process.env.JAVA_HOME) {
  if (!javaHome) {
    throw new Error('JAVA_HOME environment variable is not set.');
  }
  const cacertsPath = `${javaHome}/lib/security/cacerts`;
  const keytoolCmd = `keytool -import -trustcacerts -keystore "${cacertsPath}" -storepass changeit -noprompt -alias ${alias} -file "${certPath}"`;
  try {
    execSync(keytoolCmd, { stdio: 'inherit' });
    console.log(`Certificate imported to Java truststore with alias "${alias}".`);
  } catch (err) {
    console.error('Failed to import certificate to Java truststore:', err.message);
  }
}

/**
 * Imports a certificate into the .NET trusted root store (Windows only).
 * @param {string} certPath - Path to the certificate file
 */
export function importCertToDotnetTrust(certPath) {
  try {
    // Windows: Use certutil to add to the trusted root store
    if (process.platform === 'win32') {
      execSync(`certutil -addstore -f "Root" "${certPath}"`, { stdio: 'inherit' });
      console.log(`Certificate imported to Windows Root store for .NET: ${certPath}`);
    } else {
      // On Linux/macOS, .NET trusts system CA store by default.
      // Optionally, you can append to /etc/ssl/certs/ca-certificates.crt or use update-ca-certificates.
      console.warn('Automatic .NET certificate trust is only implemented for Windows. On Linux/macOS, ensure your CA is trusted by the OS.');
    }
  } catch (err) {
    console.error('Failed to import certificate to .NET trust store:', err.message);
  }
}
