data "aws_subnets" "public" {
  filter {
    name   = "vpc-id"
    values = [var.vpc_id]
  }

  tags = {
    visibility               = "public"
    "install.nuon.co/id"     = var.nuon_id
    "network.nuon.co/domain" = "public"
  }
}
