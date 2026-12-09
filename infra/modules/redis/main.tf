variable "name" { type = string }
variable "environment" { type = string }

resource "aws_elasticache_cluster" "this" {
  cluster_id      = "acme-${var.environment}-${var.name}"
  engine          = "redis"
  node_type       = "cache.t4g.micro"
  num_cache_nodes = 1
  tags            = { environment = var.environment, managed_by = "port-factory" }
}
