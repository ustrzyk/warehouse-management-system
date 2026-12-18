const {
  AndroidConfig,
  withAndroidManifest,
  withDangerousMod,
} = require('expo/config-plugins')

const fs = require('node:fs/promises')
const path = require('node:path')

// Wersja dla debug: HTTP tylko do localhost, do tego ufam certyfikatom użytkownika.
const networkSecurityConfig = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>

    <domain-config cleartextTrafficPermitted="true">
        <domain includeSubdomains="false">localhost</domain>
        <domain includeSubdomains="false">127.0.0.1</domain>
    </domain-config>

    <debug-overrides>
        <trust-anchors>
            <certificates src="user" />
        </trust-anchors>
    </debug-overrides>
</network-security-config>
`

// Wersja produkcyjna: blokuję nieszyfrowany ruch i ufam tylko certyfikatom systemowym.
const productionNetworkSecurityConfig = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
`

// Plugin Expo: podpinam network_security_config w manifeście i zapisuję pliki XML.
function withAndroidNetworkSecurity(config) {
  // Wskazuję w AndroidManifest plik z regułami bezpieczeństwa sieci.
  config = withAndroidManifest(config, (config) => {
    const application =
      AndroidConfig.Manifest.getMainApplicationOrThrow(
        config.modResults,
      )

    application.$['android:networkSecurityConfig'] =
      '@xml/network_security_config'

    return config
  })

  // Przy prebuildzie tworzę katalogi res/xml dla main, debug i debugOptimized.
  config = withDangerousMod(config, [
    'android',
    async (config) => {
      const androidRoot =
        config.modRequest.platformProjectRoot

      const mainXmlDirectory = path.join(
        androidRoot,
        'app',
        'src',
        'main',
        'res',
        'xml',
      )

      const debugXmlDirectory = path.join(
        androidRoot,
        'app',
        'src',
        'debug',
        'res',
        'xml',
      )

      const debugOptimizedXmlDirectory = path.join(
        androidRoot,
        'app',
        'src',
        'debugOptimized',
        'res',
        'xml',
      )

      await fs.mkdir(mainXmlDirectory, {
        recursive: true,
      })

      await fs.mkdir(debugXmlDirectory, {
        recursive: true,
      })

      await fs.mkdir(debugOptimizedXmlDirectory, {
        recursive: true,
      })

      // Main dostaje wersję produkcyjną, a warianty debug tę z localhostem.
      await fs.writeFile(
        path.join(
          mainXmlDirectory,
          'network_security_config.xml',
        ),
        productionNetworkSecurityConfig,
        'utf8',
      )

      await fs.writeFile(
        path.join(
          debugXmlDirectory,
          'network_security_config.xml',
        ),
        networkSecurityConfig,
        'utf8',
      )

      await fs.writeFile(
        path.join(
          debugOptimizedXmlDirectory,
          'network_security_config.xml',
        ),
        networkSecurityConfig,
        'utf8',
      )

      return config
    },
  ])

  return config
}

module.exports = withAndroidNetworkSecurity
