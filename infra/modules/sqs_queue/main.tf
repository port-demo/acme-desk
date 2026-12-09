variable "name" { type = string }
variable "environment" { type = string }
variable "fifo" {
  type    = bool
  default = false
}

resource "aws_sqs_queue" "this" {
  name       = "acme-${var.environment}-${var.name}${var.fifo ? ".fifo" : ""}"
  fifo_queue = var.fifo
  tags       = { environment = var.environment, managed_by = "port-factory" }
}

output "url" { value = aws_sqs_queue.this.url }
