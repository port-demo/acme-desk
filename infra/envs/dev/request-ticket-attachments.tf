module "ticket_attachments" {
  source      = "../../modules/s3_bucket"
  name        = "ticket-attachments"
  environment = local.environment
  versioning  = true
}

output "ticket_attachments_bucket" {
  value = module.ticket_attachments.bucket
}
