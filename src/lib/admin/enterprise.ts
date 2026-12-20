import type { EnterpriseFeature, LicenseStatus } from '../api/contract'

export const featureLabels: Record<EnterpriseFeature, { name: string; hint: string }> = {
  saml: { name: 'SAML single sign-on', hint: 'Okta, Entra ID, Google Workspace and others' },
  oidc: { name: 'OIDC single sign-on', hint: 'Authentik, Keycloak, Auth0 and others' },
  scim: { name: 'SCIM provisioning', hint: 'Your identity provider adds and removes people' },
  audit: { name: 'Audit export and retention', hint: 'CSV or JSON lines, and auto-delete old entries' },
  'white-label': { name: 'Hide the Powered by label', hint: 'Your panel, your name only' },
}

const day = 86_400_000
const ahead = (days: number) => new Date(Date.now() + days * day).toISOString()

export const sampleLicense: LicenseStatus = {
  state: 'active',
  license: { id: 'lic_8f3k2m', customer: 'Survival SMP Hosting', email: 'ops@example.net', plan: 'enterprise', features: ['saml', 'oidc', 'scim', 'audit', 'white-label'], seats: 10, issuedAt: ahead(-120), expiresAt: ahead(245) },
  error: null,
  keyConfigured: true,
  features: ['saml', 'oidc', 'scim', 'audit', 'white-label'],
  graceEndsAt: ahead(259),
  nodes: { used: 4, seats: 10, over: false },
}

export const ENTERPRISE_URL = 'https://cloud.imperiumpanel.com/enterprise'
