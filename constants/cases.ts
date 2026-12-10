import { CaseId, CaseStudy } from '../types/case'

export const CASES: readonly CaseStudy[] = [
  {
    id: 'nucash',
    company: 'NuCash',
    period: '2017–2019',
    title: 'Search that went from 140 seconds to 210 milliseconds',
    summary: 'The search endpoint was too slow to use, so I made the database find answers directly and remember repeat queries.',
    metric: {
      label: 'Search request time',
      before: '140 s',
      after: '210 ms',
      delta: '~670× faster',
    },
    beats: {
      problem: 'Every search made the database read everything, so one request took about 140 seconds.',
      approach: 'Indexed the data correctly so the database jumps straight to matches, and cached queries so repeats skip the database.',
      result: 'The same search now answers in 210 ms, roughly 670 times faster.',
    },
    scene: 'search-latency',
    diagramLabel:
      'Diagram of a search request going from an app through a search API to a MySQL database. Before, the database scans everything and the request takes 140 seconds. After indexing and caching, it answers in 210 milliseconds and repeat requests are served from a cache.',
  },
  {
    id: 'idwall',
    company: 'idwall',
    period: '2023–2025',
    title: 'A shared platform that cut delivery from 12 weeks to 2',
    summary: 'As part of a team, I helped build shared backend services so product teams ship reliable, secure and uniform services with less effort.',
    metric: {
      label: 'Time to deliver',
      before: '12 weeks',
      after: '2 weeks',
      delta: '6× faster',
    },
    beats: {
      problem: 'Each product team built its own copies of the same blocks, such as auth, observability and orchestration, before it could ship.',
      approach: 'Moved those blocks into one shared platform layer underneath every team, so each team only writes its own product code.',
      result: 'Teams ship reliable, secure and uniform services with less effort. Delivery time fell from 12 weeks to 2.',
    },
    scene: 'platform-layer',
    diagramLabel:
      'Diagram of three product teams. Before, each team builds its own copies of auth, observability and orchestration and delivery takes 12 weeks. After, those blocks collapse into one shared platform layer, each team lane shrinks, and delivery takes 2 weeks.',
  },
  {
    id: 'sasi',
    company: 'SASI',
    period: '2019–2023',
    title: 'A scheduling system used by 200,000+ people every week',
    summary: 'Go and Node.js services handle millions of requests a day for a scheduling system with more than 200,000 weekly users.',
    metric: {
      label: 'Weekly users',
      before: '0',
      after: '200k+',
    },
    beats: {
      problem: 'A scheduling system had to stay fast and available as weekly usage climbed past 200,000 users.',
      approach: 'Go and Node.js services across 2 clouds and 11 accounts, observed with Grafana and Loki, built to meet ISO-27001 and LGPD/GDPR.',
      result: 'Millions of requests a day, and more than 200,000 users every week.',
    },
    scene: 'scale-out',
    diagramLabel:
      'Diagram of user traffic streaming into a services layer. Weekly users climb from zero to more than 200,000 while the services scale out across two clouds, with Grafana and Loki observability and ISO-27001 and LGPD/GDPR compliance.',
  },
  {
    id: 'ai-arc',
    company: 'IAROJUS · Matrices · CarOnSale',
    period: '2024 → now',
    title: 'The AI arc, in three stages',
    summary: 'From searching legal documents, to training LLMs in safe sandboxes, to a voice agent that resolves requests.',
    metric: {
      label: 'Stage',
      before: 'IAROJUS',
      after: 'CarOnSale',
      delta: 'current',
    },
    beats: {
      problem: 'Put LLMs to work in real products, from legal search to live phone calls.',
      approach:
        'IAROJUS: legal documents become embeddings, pgvector finds the relevant ones and an LLM streams the answer (multi-tenant SaaS, OpenAI and Gemini). Matrices: sandboxed environments where LLMs train safely and fast. CarOnSale: an AI voice agent that runs tools and workflow steps.',
      result: 'Three stages on one track. CarOnSale, where a caller’s request gets resolved, is the one I am on now.',
    },
    scene: 'ai-arc',
    diagramLabel:
      'Diagram of one track with three stages. IAROJUS turns legal documents into embeddings, searches them with pgvector and streams an LLM answer. Matrices is a sandbox where LLMs train safely. CarOnSale routes a caller’s voice through an AI voice agent and workflow steps to a resolved request.',
  },
]

export const CASES_BY_ID: Readonly<Record<CaseId, CaseStudy>> = Object.fromEntries(
  CASES.map((study) => [study.id, study]),
) as Record<CaseId, CaseStudy>
