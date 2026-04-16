Architecture:

                         ┌────────────────────┐
                         │        User (Next) │
                         └─────────┬──────────┘
                                   │
                         ┌─────────▼──────────┐
                         │   Edge Layer       │
                         │ CDN / WAF / LB     │
                         └─────────┬──────────┘
                                   │
                    ┌──────────────┼──────────────┐
                    │              │              │
              ┌─────▼─────┐  ┌─────▼─────┐  ┌─────▼─────┐
              │ API Node  │  │ API Node  │  │ API Node  │
              │ stateless │  │ stateless │  │ stateless │
              └─────┬─────┘  └─────┬─────┘  └─────┬─────┘
                    │              │              │
                    └──────────────┴───────┬──────┘
                                           │
                  ┌────────────────────────┼────────────────────────┐
                  │                        │                        │
            ┌─────▼─────┐           ┌──────▼──────┐          ┌─────▼─────┐
            │ Postgres  │           │   Redis     │          │    S3      │
            │ source of │           │ cache /     │          │ (large docs)│
            │ truth     │           │ idempotency │          │            │
            └─────┬─────┘           └─────────────┘          └────────────┘
                  │
                  │  async events
                  ▼
            ┌──────────────┐
            │ Queue/Stream │
            └──────┬───────┘
                   │
             ┌─────▼─────┐
             │ Worker /  │
             │ Indexer   │
             └─────┬─────┘
                   │
             ┌─────▼──────┐
             │ OpenSearch │
             │ (derived   │
             │ index)     │
             └────────────┘

        ┌─────────────────────────────────────────────────────┐
        │ Observability: metrics / logs / traces / alerts     │
        └─────────────────────────────────────────────────────┘

        
In memory datastore must go, I'd lean towards something like a Postgres for document metadata, and some other object storage for actual documents, like S3. We'd also have to update to handle those larger docs, as I did not hit that stretch goal. 

Need some way to keep the doc state in sync with search, so when postgres is updated, emit events that get queued up, and a worker handles the reindex. Postgres is the authority, search updated downstream, may be a delay from when an updated doc is properly updated from search, but should not be for long - but writes should always be quick. 

CI/CD:
Github Actions for pipeline, run typecheck, build, and tests, then deploy to dev/QA/prod. Then use AWS for auto-scale and region management. 

Security & Compliance:
I'd start with basic SSO (OAuth) and RBAC. Keep secrets in KMS, encrypt in transit & at rest, and keep immutable audit log on document access/updates. 

Scalability & Resilience:
Postgres setup with multiple availabity zone failover, regularly scheduled backups. The queue should help keep writes going even if there's an indexing issue. Autoscale as needed based on CPU/memory/latency. 

Monitoring & Observability: 
Always feel more comfortable with even a basic monitoring solution, so I'd want something like Datadog APM & distributed tracing so we can identify bottlenecks (error rates, latency, index lag), as well as something like RUM to understand how users are actually using the product. 

Operations & Cost: 
Start with single region and high availability, look into multiple regions if traffic/load/compliance requires. 