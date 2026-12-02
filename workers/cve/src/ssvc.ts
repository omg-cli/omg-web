import { Schema } from 'effect';

interface SsvcAssessment {
  provider: string;
  exploitation: 'active' | 'poc' | 'none' | null;
  automatable: 'yes' | 'no' | null;
  technicalImpact: 'total' | 'partial' | null;
  timestamp: string | null;
}

const ssvcOption = Schema.Struct({
  Exploitation: Schema.optional(Schema.String),
  Automatable: Schema.optional(Schema.String),
  'Technical Impact': Schema.optional(Schema.String),
});

const ssvcMetric = Schema.Struct({
  other: Schema.optional(
    Schema.Struct({
      type: Schema.optional(Schema.String),
      content: Schema.optional(
        Schema.Struct({
          timestamp: Schema.optional(Schema.String),
          options: Schema.optional(Schema.Array(ssvcOption)),
        })
      ),
    })
  ),
});

const adpContainer = Schema.Struct({
  title: Schema.optional(Schema.String),
  providerMetadata: Schema.optional(
    Schema.Struct({
      shortName: Schema.optional(Schema.String),
    })
  ),
  metrics: Schema.optional(Schema.Array(ssvcMetric)),
});

const cveSsvcDocument = Schema.parseJson(
  Schema.Struct({
    containers: Schema.optional(
      Schema.Struct({
        adp: Schema.optional(Schema.Array(adpContainer)),
      })
    ),
  })
);

function parseExploitation(value: string | undefined): SsvcAssessment['exploitation'] {
  const lowered = value?.trim().toLowerCase();
  if (lowered === 'active' || lowered === 'poc' || lowered === 'none') return lowered;
  return null;
}

function parseAutomatable(value: string | undefined): SsvcAssessment['automatable'] {
  const lowered = value?.trim().toLowerCase();
  if (lowered === 'yes' || lowered === 'no') return lowered;
  return null;
}

function parseTechnicalImpact(value: string | undefined): SsvcAssessment['technicalImpact'] {
  const lowered = value?.trim().toLowerCase();
  if (lowered === 'total' || lowered === 'partial') return lowered;
  return null;
}

/**
 * Extracts CISA Vulnrichment SSVC decision points from a canonical CVE JSON v5 payload
 * (`containers.adp[].metrics[].other.type === 'ssvc'`). Zero extra network calls.
 */
export function extractCisaSsvc(payloadJson: string): SsvcAssessment | null {
  let decoded: typeof cveSsvcDocument.Type;
  try {
    decoded = Schema.decodeUnknownSync(cveSsvcDocument)(payloadJson);
  } catch {
    return null;
  }

  for (const adp of decoded.containers?.adp ?? []) {
    const shortName = adp.providerMetadata?.shortName?.trim();
    const title = adp.title?.trim();
    const provider = shortName || title || 'CISA ADP';

    for (const metric of adp.metrics ?? []) {
      const other = metric.other;
      if (!other?.type || other.type.toLowerCase() !== 'ssvc') continue;

      let exploitation: SsvcAssessment['exploitation'] = null;
      let automatable: SsvcAssessment['automatable'] = null;
      let technicalImpact: SsvcAssessment['technicalImpact'] = null;

      for (const option of other.content?.options ?? []) {
        if (option.Exploitation !== undefined) {
          exploitation = parseExploitation(option.Exploitation);
        }
        if (option.Automatable !== undefined) {
          automatable = parseAutomatable(option.Automatable);
        }
        if (option['Technical Impact'] !== undefined) {
          technicalImpact = parseTechnicalImpact(option['Technical Impact']);
        }
      }

      if (exploitation !== null || automatable !== null || technicalImpact !== null) {
        return {
          provider,
          exploitation,
          automatable,
          technicalImpact,
          timestamp: other.content?.timestamp ?? null,
        };
      }
    }
  }
  return null;
}
