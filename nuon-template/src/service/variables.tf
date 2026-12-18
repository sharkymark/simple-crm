locals {
  prefix       = var.nuon_id
  name         = substr("crm-${var.nuon_id}", 0, 30)
  bucket_name  = "crm-${var.nuon_id}-${data.aws_caller_identity.current.account_id}"
  image        = strcontains(var.image_repository, "@") ? var.image_repository : "${var.image_repository}:${var.image_tag}"
  replica_path = "crm"
}

variable "region" {
  description = "AWS Region"
  type        = string
}

variable "nuon_id" {
  description = "Nuon Install ID"
  type        = string
}

variable "vpc_id" {
  description = "VPC ID where resources will be deployed"
  type        = string
}

variable "alb_security_group_id" {
  description = "Security group ID of the ALB"
  type        = string
}

variable "target_group_arn" {
  description = "ARN of the ALB target group"
  type        = string
}

variable "image_repository" {
  description = "CRM image repository from the container image component"
  type        = string
}

variable "image_tag" {
  description = "CRM image tag from the container image component"
  type        = string
}

variable "container_port" {
  description = "Port the CRM container listens on"
  type        = number
  default     = 4817
}

variable "tags" {
  description = "Tags to apply to all resources"
  type        = map(string)
  default     = {}
}
