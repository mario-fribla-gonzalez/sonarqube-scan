# Acción de Análisis SonarQube

Una GitHub Action para ejecutar análisis de calidad de código y seguridad de SonarQube en sus proyectos. 

Esta acción es compatible tanto con .NET como con otros lenguajes de programación, con soporte integrado para conexiones no seguras y validación de quality gates.

## Características

- 🔍 **Análisis de Calidad de Código**: Análisis exhaustivo de calidad de código utilizando SonarQube
- 🛡️ **Detección de Vulnerabilidades de Seguridad**: Identifica problemas de seguridad en el código fuente
- 🎯 **Compatibilidad Multi-lenguaje**: Compatible con .NET, JavaScript, TypeScript, Java, y otros lenguajes
- 🔒 **Soporte para Conexiones No Seguras**: Gestiona certificados auto-firmados y certificados de autoridades personalizadas
- ✅ **Validación de Quality Gates**: Verificación automática del estado de quality gates con informes detallados
- 📊 **Informes Detallados**: Información completa con métricas y detalles de condiciones

## Uso

### Ejemplo Básico

```yaml
- name: Análisis SonarQube
  uses: ./path/to/sonarqube-scan-action
  with:
    sonar-project-key: 'clave-proyecto'
    sonar-project-name: 'Nombre del Proyecto'
    sonar-project-version: '1.0.0'
    sonar-host-url: 'https://sonarqube.example.com'
    sonar-token: ${{ secrets.SONAR_TOKEN }}
```

### Ejemplo de Proyecto .NET

```yaml
- name: Análisis SonarQube para .NET
  uses: ./path/to/sonarqube-scan-action
  with:
    sonar-project-key: 'proyecto-dotnet'
    sonar-project-name: 'Aplicación .NET'
    sonar-project-version: '2.1.0'
    language: 'dotnet'
    sonar-host-url: 'https://sonarqube.example.com'
    sonar-token: ${{ secrets.SONAR_TOKEN }}
```

### Ejemplo Avanzado con Configuración Personalizada

```yaml
- name: Análisis SonarQube con Configuración Personalizada
  uses: ./path/to/sonarqube-scan-action
  with:
    sonar-project-key: 'proyecto-avanzado'
    sonar-project-name: 'Proyecto Avanzado'
    sonar-project-version: '3.0.0'
    language: 'javascript'
    sonar-host-url: 'https://sonarqube.internal.com'
    sonar-token: ${{ secrets.SONAR_TOKEN }}
    sonar-logging-level: 'INFO'
    sonar-branch-enabled: 'true'
    test-location-regex: '**/tests/**'
    sonar-extra-config: |
      sonar.javascript.lcov.reportPaths=coverage/lcov.info
      sonar.exclusions=**/node_modules/**
```

## Parámetros de Entrada

| Entrada | Descripción | Requerido | Por Defecto |
|---------|-------------|-----------|-------------|
| `sonar-project-key` | Clave del proyecto SonarQube | ✅ | - |
| `sonar-project-name` | Nombre del proyecto SonarQube | ✅ | - |
| `sonar-project-version` | Versión del proyecto SonarQube | ✅ | - |
| `language` | Lenguaje de programación de la aplicación | ❌ | `dotnet` |
| `sonar-host-url` | URL del servidor SonarQube | ❌ | - |
| `sonar-token` | Token para autenticación SonarQube | ❌ | - |
| `sonar-source-encoding` | Codificación de caracteres para el proyecto | ❌ | `Windows-1252` |
| `test-location-regex` | Expresión regular para localizar archivos de prueba | ❌ | `**/*.Tests` |
| `commit-sha` | SHA del commit para el análisis | ❌ | `${{ github.sha }}` |
| `sonar-logging-level` | Nivel de registro para el analizador SonarQube | ❌ | `debug` |
| `sonar-branch-enabled` | Habilitar análisis de rama | ❌ | `false` |
| `sonar-extra-config` | Configuración adicional para sonar-project.properties | ❌ | - |
| `SONAR_ALLOW_INSECURE` | Permitir conexiones HTTPS no seguras (variable de ambiente) | ❌ | `false` |

## Variables de Entorno

También puede proporcionar configuración a través de variables de entorno:

- `SONAR_HOST_URL`: URL del servidor SonarQube
- `SONAR_TOKEN`: Token de autenticación SonarQube
- `SONAR_ALLOW_INSECURE`: Permitir conexiones no seguras

## Lenguajes Compatibles

### Proyectos .NET
- Detecta automáticamente archivos `.sln`
- Utiliza `dotnet-sonarscanner`
- Es compatible con informes de cobertura OpenCover
- Incluye integración de verificación de dependencias

### Otros Lenguajes
- JavaScript/TypeScript
- Java
- Python
- PHP
- Y otros a través del `sonar-scanner` genérico

## Integración de Quality Gates

La acción verifica automáticamente el estado del Quality Gate de SonarQube después de completar el escaneo:

- ✅ **PASADO**: El análisis cumple todos los criterios de calidad
- ❌ **FALLIDO**: El análisis falla los criterios de calidad (la acción fallará)
- ⚠️ **ERROR**: No se puede obtener el estado del quality gate (solo advertencia si el análisis fue exitoso)

### Ejemplo de Salida del Quality Gate

```
Estado del Quality Gate de SonarQube:
Estado General: ERROR
Cobertura: actual=75.2 LT umbral=80.0
Líneas duplicadas: actual=2.1 GT umbral=3.0
Período: últimos 30 días (desde 2025-06-04T10:30:00+0000)
```

## Conexiones No Seguras

Para habilitar conexiones no seguras (por ejemplo, servidores SonarQube con certificados auto-firmados o autoridades de certificación personalizadas), establezca la variable de ambiente `SONAR_ALLOW_INSECURE` en `true`:

```yaml
env:
  SONAR_ALLOW_INSECURE: 'true'
```

Esta funcionalidad:
- Obtiene el certificado del servidor
- Lo importa al almacén de confianza de Java
- Lo importa al almacén de confianza de .NET (para proyectos .NET)
- Deshabilita la verificación TLS de Node.js

## Gestión de Errores

La acción proporciona informes de error detallados:

- **Entradas Faltantes**: Mensajes claros para parámetros requeridos
- **Errores del Analizador**: Salida detallada de la ejecución del sonar-scanner
- **Fallas del Quality Gate**: Métricas específicas que no cumplieron con los umbrales establecidos
- **Protección de Tiempo de Espera**: Las llamadas API están protegidas con límites de tiempo configurables

## Desarrollo

### Compilación de la Acción

```bash
npm install
npm run build
```

### Estructura del Proyecto

```
├── src/
│   ├── index.js                 # Punto de entrada principal
│   ├── sonar-installer.js       # Instalación del analizador SonarQube
│   ├── insecure-connection.js   # Gestión de certificados
│   ├── get-quality-gate-status.js # Integración API del quality gate
│   └── render-template.js       # Renderizado de plantillas de configuración
├── dist/                        # Acción construida (generada)
├── action.yml                   # Metadatos de la acción
├── package.json                 # Dependencias de Node.js
└── sonar-project.properties     # Plantilla de configuración SonarQube
```

## Contribución

1. Realizar fork del repositorio
2. Crear una rama de funcionalidad
3. Implementar los cambios
4. Realizar pruebas exhaustivas
5. Enviar un pull request

## Resolución de Problemas

### Problemas Comunes

**Problema**: `No .sln file found in the workspace`
**Solución**: Asegúrese de que su proyecto .NET tenga un archivo de solución en la raíz del repositorio o subdirectorios.

**Problema**: `SonarQube API call timed out`
**Solución**: Verifique la conectividad de su servidor SonarQube y considere aumentar los valores de tiempo de espera.

**Problema**: `Missing required input: sonar-token`
**Solución**: Asegúrese de haber configurado el secreto `SONAR_TOKEN` en la configuración de su repositorio.

**Problema**: Errores de certificado con certificados auto-firmados
**Solución**: Establezca la variable de ambiente `SONAR_ALLOW_INSECURE` en `true`.

### Modo de Depuración

Habilite el registro de depuración configurando:
```yaml
sonar-logging-level: 'DEBUG'
```

Esto proporcionará salida detallada de la ejecución del analizador SonarQube.

---
Mario Fribla

***DevOps***
