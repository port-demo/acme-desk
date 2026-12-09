variable "name" { type = string }
variable "environment" { type = string }
variable "size" {
  type    = string
  default = "small"
  validation {
    condition     = contains(["small", "medium"], var.size)
    error_message = "Only small or medium are allowed."
  }
}

locals { class = { small = "db.t4g.micro", medium = "db.t4g.medium" } }

resource "aws_db_instance" "this" {
  identifier          = "acme-${var.environment}-${var.name}"
  engine              = "postgres"
  instance_class      = local.class[var.size]
  allocated_storage   = 20
  username            = "acme"
  manage_master_user_password = true
  skip_final_snapshot = true
  tags                = { environment = var.environment, managed_by = "port-factory" }
}
