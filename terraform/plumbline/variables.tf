variable "aws_region" {
  description = "AWS region for PlumbLine platform resources."
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Deployment environment label."
  type        = string
  default     = "dev"
}

variable "name_prefix" {
  description = "Prefix applied to PlumbLine resource names."
  type        = string
  default     = "plumbline"
}

variable "github_repository" {
  description = "GitHub repo in org/name form allowed to assume the drift-scan role via OIDC."
  type        = string
}

variable "github_oidc_provider_arn" {
  description = "Existing GitHub OIDC provider ARN. If empty, one is created."
  type        = string
  default     = ""
}

variable "github_owner_id" {
  description = "GitHub owner numeric ID from the OIDC sub claim (owner@<id>). Empty = match by owner/name instead."
  type        = string
  default     = ""
}

variable "github_repo_id" {
  description = "GitHub repository numeric ID from the OIDC sub claim (repo@<id>). Empty = match by owner/name instead."
  type        = string
  default     = ""
}

variable "api_instance_type" {
  description = "EC2 instance type for the PlumbLine API host."
  type        = string
  default     = "t3.micro"
}

variable "api_ingress_cidr" {
  description = "CIDR allowed to reach the API on port 8000. Default is open because GitHub-hosted runners post scans here from changing IPs; reads on this port need no key, so restrict it if your scans come from a fixed address."
  type        = string
  default     = "0.0.0.0/0"
}

variable "frontend_ingress_cidr" {
  description = "CIDR allowed to reach the UI on port 3000, e.g. your own IP as 203.0.113.7/32. Empty (default) = no rule, so nobody can reach the UI."
  type        = string
  default     = ""
}

variable "ssh_cidr" {
  description = "Optional CIDR allowed SSH access (empty = no SSH rule)."
  type        = string
  default     = ""
}

variable "ssh_key_name" {
  description = "Optional EC2 key pair name for SSH debugging."
  type        = string
  default     = ""
}

variable "tags" {
  description = "Common tags."
  type        = map(string)
  default = {
    Project   = "PlumbLine"
    ManagedBy = "terraform"
  }
}
