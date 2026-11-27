# Backend performance

The location route's previous implementation buffered the request before checking the size. The revised handler uses a fixed 256-byte accumulation buffer and stops reading on overflow. Incoming transport chunks and buffering at the reverse proxy are outside that bound. No latency, memory-under-load or throughput benchmark was run.

Existing fixture tests cover bounded pagination over large synthetic datasets. They offer evidence about query behavior in the test fixture. Hosted query plans, production-sized performance, connection pooling, external geocoding latency and slow request behavior at the ingress remain unverified.

The continuation bounded upstream geocoding accumulation to 64 KiB while reading. This limits application buffering independently of transport buffering. The existing five-second deadline remains. The isolated suite passed its synthetic planner and pagination checks, with writable performance artifacts confined to the disposable copy. No load benchmark was added.
