// The infusion pump sample that the "Load sample project" page loads.
// Generated from demo-data/dataset.json by scripts/sync-sample.mjs, so Forge
// bundles it with the app. Don't edit by hand: edit dataset.json, then run
//   npm run sync-sample
// A test fails if the two drift apart.

const sample = {
  "project": {
    "name": "InfuSafe Pump Firmware",
    "suggestedKey": "AUR",
    "description": "Sample medical device software project for the Aurexis demo. Fictional device, fictional data."
  },
  "linkTypes": [
    {
      "name": "Verifies",
      "outward": "verifies",
      "inward": "is verified by"
    },
    {
      "name": "Mitigates",
      "outward": "mitigates",
      "inward": "is mitigated by"
    },
    {
      "name": "Implements",
      "outward": "implements",
      "inward": "is implemented by"
    }
  ],
  "items": [
    {
      "id": "SRS-012",
      "kind": "requirement",
      "role": "software",
      "summary": "SRS-012 Bolus dose is limited to 10 mL per hour",
      "description": "The pump shall reject any bolus request that would deliver more than 10 mL within a rolling 60-minute window."
    },
    {
      "id": "SRS-013",
      "kind": "requirement",
      "role": "software",
      "summary": "SRS-013 Keypad blocks bolus entries above the hourly limit",
      "description": "The bolus entry screen shall not accept a value that would exceed the limit in SRS-012."
    },
    {
      "id": "SRS-014",
      "kind": "requirement",
      "role": "software",
      "summary": "SRS-014 High-priority alarm when a bolus request exceeds the limit",
      "description": "When a bolus request would exceed the limit, the pump shall raise a high-priority audible and visual alarm within 1 second."
    },
    {
      "id": "SRS-015",
      "kind": "requirement",
      "role": "software",
      "summary": "SRS-015 Bolus history log keeps the last 72 hours",
      "description": "Each bolus request, accepted or rejected, is written to the history log with time and volume."
    },
    {
      "id": "SRS-020",
      "kind": "requirement",
      "role": "software",
      "summary": "SRS-020 Battery warning at 20 percent charge",
      "description": "The pump shall warn the user when battery charge falls to 20 percent."
    },
    {
      "id": "SRS-021",
      "kind": "requirement",
      "role": "software",
      "summary": "SRS-021 Pump keeps running for 30 minutes after low-battery alarm",
      "description": "After the low-battery alarm, delivery continues for at least 30 minutes."
    },
    {
      "id": "SRS-030",
      "kind": "requirement",
      "role": "software",
      "summary": "SRS-030 Occlusion detected within 2 minutes at 1 mL per hour",
      "description": "Downstream occlusion shall be detected within 2 minutes at the lowest rate."
    },
    {
      "id": "HAZ-03",
      "kind": "risk",
      "role": "quality",
      "summary": "HAZ-03 Overdose from a bolus above the safe hourly limit",
      "description": "Hazardous situation: patient receives more drug than prescribed through repeated boluses. Severity: critical. Controls: SRS-012, SRS-013, SRS-014."
    },
    {
      "id": "HAZ-04",
      "kind": "risk",
      "role": "quality",
      "summary": "HAZ-04 Limit alarm is not noticed by the nurse",
      "description": "Hazardous situation: the over-limit alarm sounds but nobody responds. Controls: SRS-014 alarm priority and volume."
    },
    {
      "id": "HAZ-07",
      "kind": "risk",
      "role": "quality",
      "summary": "HAZ-07 Delivery stops because the battery runs out",
      "description": "Hazardous situation: therapy interrupted. Controls: SRS-020, SRS-021."
    },
    {
      "id": "HAZ-09",
      "kind": "risk",
      "role": "quality",
      "summary": "HAZ-09 Occlusion not detected in time",
      "description": "Hazardous situation: no delivery while the pump reports normal. Controls: SRS-030."
    },
    {
      "id": "TC-021",
      "kind": "test",
      "role": "test",
      "summary": "TC-021 Bolus above 10 mL in 60 minutes is rejected",
      "done": true
    },
    {
      "id": "TC-022",
      "kind": "test",
      "role": "test",
      "summary": "TC-022 Keypad refuses a bolus entry above the limit",
      "done": true
    },
    {
      "id": "TC-023",
      "kind": "test",
      "role": "test",
      "summary": "TC-023 Over-limit alarm sounds within 1 second",
      "done": true
    },
    {
      "id": "TC-024",
      "kind": "test",
      "role": "test",
      "summary": "TC-024 Rejected bolus appears in the history log",
      "done": true
    },
    {
      "id": "TC-030",
      "kind": "test",
      "role": "test",
      "summary": "TC-030 Risk control check: overdose controls work together",
      "done": true
    },
    {
      "id": "TC-031",
      "kind": "test",
      "role": "test",
      "summary": "TC-031 Usability test: nurses notice the over-limit alarm",
      "done": true
    },
    {
      "id": "TC-040",
      "kind": "test",
      "role": "test",
      "summary": "TC-040 Battery warning at 20 percent",
      "done": true
    },
    {
      "id": "TC-041",
      "kind": "test",
      "role": "test",
      "summary": "TC-041 30 minutes of delivery after low-battery alarm",
      "done": true
    },
    {
      "id": "TC-050",
      "kind": "test",
      "role": "test",
      "summary": "TC-050 Occlusion detected within 2 minutes",
      "done": false
    },
    {
      "id": "BUG-07",
      "kind": "defect",
      "role": "software",
      "summary": "Bolus limit check is off by one at exactly 10 mL",
      "description": "A request that brings the hourly total to exactly 10.0 mL is rejected. Expected: accepted.",
      "done": false
    },
    {
      "id": "BUG-11",
      "kind": "defect",
      "role": "software",
      "summary": "History log shows times in UTC instead of local time",
      "done": true
    },
    {
      "id": "BUG-15",
      "kind": "defect",
      "role": "software",
      "summary": "Battery icon flickers at 21 percent",
      "done": false
    }
  ],
  "links": [
    {
      "type": "Implements",
      "from": "SRS-013",
      "to": "SRS-012"
    },
    {
      "type": "Implements",
      "from": "SRS-014",
      "to": "SRS-012"
    },
    {
      "type": "Implements",
      "from": "SRS-015",
      "to": "SRS-014"
    },
    {
      "type": "Mitigates",
      "from": "SRS-012",
      "to": "HAZ-03"
    },
    {
      "type": "Mitigates",
      "from": "SRS-014",
      "to": "HAZ-04"
    },
    {
      "type": "Verifies",
      "from": "TC-021",
      "to": "SRS-012"
    },
    {
      "type": "Verifies",
      "from": "TC-022",
      "to": "SRS-013"
    },
    {
      "type": "Verifies",
      "from": "TC-023",
      "to": "SRS-014"
    },
    {
      "type": "Verifies",
      "from": "TC-024",
      "to": "SRS-015"
    },
    {
      "type": "Verifies",
      "from": "TC-030",
      "to": "HAZ-03"
    },
    {
      "type": "Verifies",
      "from": "TC-031",
      "to": "HAZ-04"
    },
    {
      "type": "Relates",
      "from": "BUG-07",
      "to": "SRS-012"
    },
    {
      "type": "Relates",
      "from": "BUG-11",
      "to": "SRS-015"
    },
    {
      "type": "Implements",
      "from": "SRS-021",
      "to": "SRS-020"
    },
    {
      "type": "Mitigates",
      "from": "SRS-020",
      "to": "HAZ-07"
    },
    {
      "type": "Mitigates",
      "from": "SRS-021",
      "to": "HAZ-07"
    },
    {
      "type": "Verifies",
      "from": "TC-040",
      "to": "SRS-020"
    },
    {
      "type": "Verifies",
      "from": "TC-041",
      "to": "SRS-021"
    },
    {
      "type": "Relates",
      "from": "BUG-15",
      "to": "SRS-020"
    },
    {
      "type": "Mitigates",
      "from": "SRS-030",
      "to": "HAZ-09"
    },
    {
      "type": "Verifies",
      "from": "TC-050",
      "to": "SRS-030"
    }
  ],
  "comments": [
    {
      "on": "HAZ-03",
      "text": "Decision: residual risk accepted with three controls (hourly limit, keypad block, high-priority alarm). Limit kept at 10 mL per hour after the clinical review on 14 September 2026. Any change to the limit needs a new clinical review."
    },
    {
      "on": "HAZ-04",
      "text": "Decision: over-limit alarm stays high priority. Medium priority was rejected because the usability study (TC-031) showed 3 of 12 nurses missed it."
    },
    {
      "on": "SRS-012",
      "text": "Clinical feedback from St. Anne's pilot site: oncology nurses ask for 12 mL per hour for some protocols. Logged for the next release."
    }
  ],
  "pages": [
    {
      "id": "PAGE-SRS",
      "title": "InfuSafe Software Requirements Specification v3",
      "linkTo": [
        "SRS-012",
        "SRS-013",
        "SRS-014",
        "SRS-015",
        "SRS-020",
        "SRS-021",
        "SRS-030"
      ],
      "labels": [
        "srs"
      ],
      "body": "<h2>Bolus delivery</h2><p>SRS-012: the pump shall reject any bolus request that would deliver more than 10 mL within a rolling 60-minute window.</p><p>SRS-013: the bolus entry screen shall not accept a value that would exceed the SRS-012 limit.</p><p>SRS-014: when a bolus request would exceed the limit, the pump raises a high-priority alarm within 1 second.</p><h2>Power</h2><p>SRS-020 and SRS-021 cover battery warnings and reserve time.</p>"
    },
    {
      "id": "PAGE-RMF",
      "title": "Risk Management File: bolus delivery",
      "linkTo": [
        "HAZ-03",
        "HAZ-04"
      ],
      "labels": [
        "risk-management"
      ],
      "body": "<h2>HAZ-03 Overdose from a bolus above the safe hourly limit</h2><p>Severity: critical. Probability after controls: remote. Controls: SRS-012 hourly limit of 10 mL, SRS-013 keypad block, SRS-014 high-priority alarm. Verified by TC-030.</p><h2>HAZ-04 Limit alarm not noticed</h2><p>Control: SRS-014 alarm priority. Verified by usability test TC-031.</p>"
    },
    {
      "id": "PAGE-DEC",
      "title": "Decision: bolus limit kept at 10 mL per hour (14 September 2026)",
      "linkTo": [
        "HAZ-03"
      ],
      "labels": [
        "decision"
      ],
      "body": "<p><strong>Decision:</strong> keep the bolus limit at 10 mL per hour for release 2.4.</p><p><strong>Context:</strong> HAZ-03 overdose risk. Options considered: 10 mL (kept), 12 mL (rejected until a clinical review covers oncology protocols).</p><p><strong>Decided by:</strong> clinical lead, quality lead and software lead. Affects SRS-012, SRS-013 and HAZ-03.</p><p><strong>Revisit when:</strong> clinical feedback asks for a higher limit.</p>"
    },
    {
      "id": "PAGE-TP",
      "title": "Verification plan: release 2.4",
      "linkTo": [
        "TC-021",
        "TC-022",
        "TC-023",
        "TC-030",
        "TC-031"
      ],
      "labels": [
        "test-plan"
      ],
      "body": "<p>Covers bolus limit tests TC-021 to TC-024, risk control test TC-030 and usability test TC-031.</p>"
    }
  ]
};

export default sample;
