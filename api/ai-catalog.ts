import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireGet, sendJson } from '../src/http-json.js';

// The AI Catalog for this host (Agent Resource Discovery, ARD): where a
// client that knows only mcp.moyneross.com finds the server card and the
// agent skills. Served at /.well-known/ard.json and, for clients that still
// read the earlier path, /.well-known/ai-catalog.json (vercel.json).
//
// Registries that crawl this host score an entry on whether it names and
// describes itself and carries sample questions, so each entry does. The
// names, descriptions and questions are the same as moyneross.com's
// /.well-known/ard.json (website repo), so the two hosts read as one set:
// change them in both places. One difference on purpose: the server
// description here gives no paper or page counts, which move with every
// publication; the server card and the tools report the live numbers. No
// dates or version numbers either, for the same reason.
const PUBLISHER = 'Moyne Ross';
const REPO = 'https://github.com/Steven3265/moyneross-mcp';

const BODY = {
  specVersion: '1.0',
  host: {
    displayName: 'Moyne Ross',
    identifier: 'moyneross.com',
    documentationUrl: 'https://moyneross.com/assistants',
    logoUrl: 'https://mcp.moyneross.com/moyneross-icon-256.png',
  },
  entries: [
    {
      identifier: 'urn:air:moyneross.com:server:moyneross',
      displayName: 'Moyne Ross',
      type: 'application/mcp-server-card+json',
      url: 'https://mcp.moyneross.com/mcp/server-card',
      description: 'Moyne Ross research on commercial property and capital: search and cite the Capital Made Physical papers and the Technical Library pages on building elements and spaces to the section, the Capital Register and MR Index methodology, and a sample Capital Strategy.',
      tags: [
        'commercial-property',
        'capital-planning',
        'capex',
        'asset-management',
        'due-diligence',
        'research',
        'building-pathology',
        'technical-due-diligence',
        'read-only',
      ],
      capabilities: [
        'search_research',
        'list_papers',
        'get_paper',
        'list_technical_pages',
        'get_technical_page',
        'trace_connections',
        'building_brief',
        'compare_technical_sections',
        'translate_term',
        'explain_method',
        'get_sample_strategy',
        'cite_paper',
        'working_with_moyne_ross',
        'start_strategy_link',
      ],
      representativeQueries: [
        'should we refurbish or redevelop an ageing 1970s office',
        'is deferred maintenance a form of debt',
        'what causes horizontal cracking in a brick cavity wall',
        'how serious is corroding reinforcement in a car park slab',
        'what does a ten-year capital plan for a warehouse contain',
      ],
      metadata: {
        publisher: PUBLISHER,
        jurisdiction: 'Australia, United Kingdom, United States',
        authentication: 'none',
        readOnly: true,
        canonicalSite: 'https://moyneross.com',
        openapi: 'https://mcp.moyneross.com/openapi.json',
        repository: REPO,
      },
    },
    {
      identifier: 'urn:air:moyneross.com:skill:commercial-capital-research',
      displayName: 'Commercial Capital Research',
      type: 'application/ai-skill+md',
      url: 'https://mcp.moyneross.com/skills/commercial-capital-research/SKILL.md',
      description: 'Answer capital-planning and building-element questions for commercial and multi-unit buildings from Moyne Ross research and the Technical Library, cited to the section, with limitations carried through.',
      tags: ['commercial-property', 'capital-planning', 'research', 'citations'],
      representativeQueries: [
        'what drives capital expenditure in an ageing office building',
        'when does a building become obsolete',
        'how should a capex plan treat uncertainty',
        'cite the research on deferred maintenance',
      ],
      metadata: {
        publisher: PUBLISHER,
        repository: `${REPO}/tree/main/skills/commercial-capital-research`,
      },
    },
    {
      identifier: 'urn:air:moyneross.com:skill:capital-strategy-handover',
      displayName: 'Capital Strategy Hand-over',
      type: 'application/ai-skill+md',
      url: 'https://mcp.moyneross.com/skills/capital-strategy-handover/SKILL.md',
      description: 'Help a person who asks for one to request a Moyne Ross Capital Strategy for a commercial or multi-unit building, with only the details they give.',
      tags: ['commercial-property', 'capital-strategy'],
      representativeQueries: [
        'I want a ten-year capital plan for my office building',
        'how do I get a capital strategy for a warehouse in the UK',
      ],
      metadata: {
        publisher: PUBLISHER,
        repository: `${REPO}/tree/main/skills/capital-strategy-handover`,
      },
    },
  ],
};
const ETAG = `"${createHash('sha256').update(JSON.stringify(BODY)).digest('hex').slice(0, 16)}"`;

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  if (!requireGet(req, res)) return;
  res.setHeader('ETag', ETAG);
  if (req.headers['if-none-match'] === ETAG) {
    res.statusCode = 304;
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
    res.end();
    return;
  }
  sendJson(res, 200, BODY, 'public, max-age=3600, s-maxage=3600', 'application/ai-catalog+json; charset=utf-8');
}
