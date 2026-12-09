variable "name" { type = string }
variable "environment" { type = string }
variable "versioning" {
  type    = bool
  default = true
}

resource "aws_s3_bucket" "this" {
  bucket = "acme-${var.environment}-${var.name}"
  tags   = { environment = var.environment, managed_by = "port-factory" }
}

resource "aws_s3_bucket_versioning" "this" {
  bucket = aws_s3_bucket.this.id
  versioning_configuration { status = var.versioning ? "Enabled" : "Suspended" }
}

output "bucket" { value = aws_s3_bucket.this.bucket }
