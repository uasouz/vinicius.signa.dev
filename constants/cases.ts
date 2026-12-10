import { CaseStudy } from '../types/case'
import { CompanyId } from '../types/me'

/** Every case, grouped by company in the order the Experience section shows them. */
export const CASES: readonly CaseStudy[] = [
  {
    id: 'nucash-search',
    company: 'nucash',
    status: 'written',
    title: 'Search: 140 s → 210 ms',
    summary: 'A search endpoint took about 140 seconds per request. Correct indexes and query caching brought it down to 210 ms.',
    metric: { label: 'Request time', before: '140 s', after: '210 ms' },
    beats: {
      problem: 'Every search made MySQL walk the whole table, so one request took about 140 seconds.',
      approach: 'Indexed the data correctly, so the database goes straight to the matching rows, and cached queries, so a repeat search never reaches the database.',
      result: 'The same search answers in 210 ms, and repeat searches stop at the cache.',
    },
    scene: 'nucash-search',
    diagramLabel:
      'Isometric diagram of a search going from a client through an API to a MySQL table. First the database scans every row and the request takes about 140 seconds. Then an index tree and a query cache rise, the request goes straight to its row in 210 milliseconds, and a repeat request bounces off the cache.',
  },
  {
    id: 'nucash-kotlin',
    company: 'nucash',
    status: 'coming',
    title: 'From a legacy Ionic app to native Kotlin',
    summary:
      'I led the team’s move from the legacy Ionic hybrid app to a native Android app in Kotlin, back when Kotlin was still new, and kept the app at around 15 MB.',
    metric: { label: 'App size', after: '~15 MB' },
    scene: 'nucash-kotlin',
    diagramLabel:
      'Isometric diagram of a phone shown as stacked layers. The hybrid webview layer, an HTML wrapper inside a shell, lifts out and native Kotlin layers drop in its place. The screen turns crisp and a size gauge settles near 15 MB.',
  },
  {
    id: 'nucash-microservices',
    company: 'nucash',
    status: 'written',
    title: 'Monolith to microservices',
    summary: 'The PHP monolith moved to Node.js and Go microservices, and the delivery cycle went from 3 weeks to 12 days.',
    metric: { label: 'Delivery cycle', before: '3 weeks', after: '12 days' },
    beats: {
      problem: 'One PHP monolith held every feature, so each change waited for a release cycle of about 3 weeks.',
      approach: 'Split the monolith into Node.js and Go microservices that the team can change and deploy one at a time.',
      result: 'Faster collaboration across the team, and a delivery cycle of 12 days instead of 3 weeks.',
    },
    scene: 'nucash-microservices',
    diagramLabel:
      'Isometric diagram of one large monolith block splitting into smaller services joined by tracks. Deploy marbles flow between them faster after the split, as the delivery cycle drops from 3 weeks to 12 days.',
  },
  {
    id: 'sasi-scheduling',
    company: 'sasi',
    status: 'written',
    title: 'Scheduling for 200k+ users a week',
    summary:
      'A scheduling system that serves more than 200,000 users every week, on Go and Node.js services that handle millions of requests a day.',
    metric: { label: 'Weekly users', after: '200k+' },
    beats: {
      problem: 'The platform needed a scheduling system that stays fast while hundreds of thousands of people book every week.',
      approach: 'Go and Node.js services that scale out under load, observed with Grafana and Loki.',
      result: 'More than 200,000 users every week, and millions of requests a day.',
    },
    scene: 'sasi-scheduling',
    diagramLabel:
      'Isometric diagram of user marbles streaming into a scheduling service that scales out its instances while a calendar grid lights up, serving more than 200,000 users a week.',
  },
  {
    id: 'sasi-aws-org',
    company: 'sasi',
    status: 'coming',
    title: 'Many AWS accounts, one organization',
    summary: 'I managed cloud resources across 2 clouds and 11 accounts organized in OUs, with ISO-27001 and LGPD/GDPR compliance.',
    metric: { label: 'Footprint', after: '2 clouds · 11 accounts' },
    scene: 'sasi-aws-org',
    diagramLabel:
      'Isometric diagram of an organization root with organizational-unit platforms stacked beneath it as a tree of 11 account blocks, with policy beams flowing down from the root.',
  },
  {
    id: 'sasi-webhooks',
    company: 'sasi',
    status: 'written',
    title: 'Per-tenant webhooks for ~1,400 customers',
    summary:
      'A webhook orchestrator that gives every customer its own API Gateway, Lambda, SQS queue and dead-letter queue, so no single customer can use up the write capacity for everyone.',
    metric: { label: 'Webhook pipelines', before: '1 shared endpoint', after: '1 per tenant (~1,400)' },
    beats: {
      problem:
        'About 1,400 tenants received notifications and alerts from the main system through one shared webhook endpoint. Each tenant could have hundreds of thousands of mobile users, so one busy tenant could take the whole write capacity.',
      approach:
        'Built a small webhook orchestrator that creates and manages an API Gateway config, a Lambda, an SQS queue and a dead-letter queue for each customer.',
      result:
        'Every tenant is isolated. The system stayed available and processed every message, even through spikes of hundreds of thousands of requests.',
    },
    scene: 'sasi-webhooks',
    diagramLabel:
      'Isometric diagram of many tenants sending webhooks into one shared endpoint until one busy tenant floods it. An orchestrator then builds a separate lane for each tenant, with its own API Gateway, Lambda, SQS queue and dead-letter queue, and a spike in one lane no longer affects the others.',
  },
  {
    id: 'sasi-alerts',
    company: 'sasi',
    status: 'written',
    title: 'Real-time alerts from offline-first apps',
    summary:
      'A no-code platform for dynamic apps with backend-driven UI that collects real-time data from hundreds of thousands to millions of users, even without internet.',
    metric: { label: 'Users served', after: 'hundreds of thousands to millions' },
    beats: {
      problem:
        'Data had to reach monitoring and processing systems in real time from mobile apps used by hundreds of thousands to millions of people, even when those apps lost their internet connection.',
      approach:
        'A no-code platform builds dynamic apps whose UI and actions the backend drives. The apps work offline first and sync when they reconnect. The backend routes each message to the monitoring and data-processing systems, including the per-tenant webhook pipelines, and sends push notifications back.',
      result:
        'Real-time data collection that keeps working without internet, with a good level of UI customization and push notification support.',
    },
    scene: 'sasi-alerts',
    diagramLabel:
      'Isometric diagram of phones running backend-driven apps that keep collecting data while offline. When they reconnect, the data syncs to the backend, which routes it to monitoring, data processing and the webhook pipelines, and push notifications return to the phones.',
  },
  {
    id: 'idwall-platform',
    company: 'idwall',
    status: 'written',
    title: 'A shared platform: 12 weeks → 2',
    summary:
      'As part of a team, I built shared backend services so other teams ship reliable, secure and uniform services with less effort.',
    metric: { label: 'Delivery time', before: '12 weeks', after: '2 weeks' },
    beats: {
      problem: 'Each product team built its own auth, observability and orchestration before it could ship a service.',
      approach: 'Moved those blocks into shared backend services that every team builds on.',
      result: 'Teams ship reliable, secure and uniform services with less effort, and delivery time fell from 12 weeks to 2.',
    },
    scene: 'idwall-platform',
    diagramLabel:
      'Isometric diagram of product-team buildings that each carry their own auth, observability and orchestration blocks. The blocks slide down into one shared platform slab and the buildings get lighter, as delivery time drops from 12 weeks to 2.',
  },
  {
    id: 'idwall-eib',
    company: 'idwall',
    status: 'coming',
    title: 'An EIB with backend-driven UI',
    summary:
      'I built an EIB with a backend-driven UI system for compliance reports, 100% compatible with the system the company had built over the previous years.',
    scene: 'idwall-eib',
    diagramLabel:
      'Isometric diagram of a backend emitting UI-schema marbles that assemble report screens on a client, next to the existing system, linked to it by a 100% compatible handshake beam.',
  },
  {
    id: 'iarojus-rag',
    company: 'iarojus',
    status: 'coming',
    title: 'Legal answers with RAG',
    summary:
      'A multi-tenant legal AI SaaS: RAG over legal documents with pgvector, and streaming LLM answers from OpenAI and Gemini.',
    scene: 'iarojus-rag',
    diagramLabel:
      'Isometric diagram of legal documents turning into embedding chips that go into a pgvector cylinder. A query pulls the nearest chips and an LLM streams answer tokens out.',
  },
  {
    id: 'matrices-envs',
    company: 'matrices',
    status: 'coming',
    title: 'Environments for LLM training',
    summary: 'Environments that enable safe, fast LLM training.',
    scene: 'matrices-envs',
    diagramLabel:
      'Isometric diagram of glass sandboxes on a plate, each running an agent marble through tasks, with results flowing back to a training core.',
  },
  {
    id: 'caronsale-voice',
    company: 'caronsale',
    status: 'coming',
    title: 'AI voice agents',
    summary: 'AI voice agents for customer-facing service, with complex workflows and tools.',
    scene: 'caronsale-voice',
    diagramLabel:
      'Isometric diagram of a call arriving as sound rings at an agent core, which routes it through workflow steps and tool blocks until a resolved marble returns.',
  },
]

export function casesFor(company: CompanyId): readonly CaseStudy[] {
  return CASES.filter((study) => study.company === company)
}

/** The FIG. number printed on a scene's plate: the case's position in the whole list. */
export function figureNumber(study: CaseStudy): number {
  return CASES.indexOf(study) + 1
}
