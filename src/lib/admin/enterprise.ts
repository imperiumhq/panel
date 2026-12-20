import type { EnterpriseFeature } from '../api/contract'

export const featureLabels: Record<EnterpriseFeature, { name: string; hint: string }> = {
  saml: { name: 'SAML single sign-on', hint: 'Okta, Entra ID, Google Workspace and others' },
  oidc: { name: 'OIDC single sign-on', hint: 'Authentik, Keycloak, Auth0 and others' },
  scim: { name: 'SCIM provisioning', hint: 'Your identity provider adds and removes people' },
  audit: { name: 'Audit export and retention', hint: 'CSV or JSON lines, and auto-delete old entries' },
  'white-label': { name: 'Hide the Powered by label', hint: 'Your panel, your name only' },
}

export const ENTERPRISE_URL = 'https://cloud.imperiumpanel.com/enterprise'
