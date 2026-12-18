output "cluster_name" {
  description = "Name of the ECS cluster"
  value       = aws_ecs_cluster.this.name
}

output "cluster_arn" {
  description = "ARN of the ECS cluster"
  value       = aws_ecs_cluster.this.arn
}

output "service_name" {
  description = "Name of the ECS service"
  value       = aws_ecs_service.this.name
}

output "security_group_id" {
  description = "Security group ID of the CRM tasks"
  value       = aws_security_group.ecs_tasks.id
}

output "replica_bucket" {
  description = "S3 bucket holding the Litestream replica"
  value       = aws_s3_bucket.replica.bucket
}

output "replica_path" {
  description = "Prefix of the Litestream replica in the bucket"
  value       = local.replica_path
}
