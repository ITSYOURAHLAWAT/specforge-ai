terraform {
  required_version = ">= 1.5.0"

  required_providers {
    vercel = {
      source  = "vercel/vercel"
      version = "~> 2.0"
    }
  }
}

provider "vercel" {
  # Authenticate via the VERCEL_API_TOKEN environment variable
}

variable "project_name" {
  type        = string
  description = "Name of the Vercel project"
  default     = "specforge-ai"
}

variable "gemini_api_key" {
  type        = string
  description = "Google Gemini API key"
  sensitive   = true
}

variable "database_url" {
  type        = string
  description = "Neon Postgres database connection URL"
  sensitive   = true
}

resource "vercel_project" "specforge_ai" {
  name      = var.project_name
  framework = "nextjs"
}

resource "vercel_project_environment_variable" "gemini_api_key" {
  project_id = vercel_project.specforge_ai.id
  key        = "GEMINI_API_KEY"
  value      = var.gemini_api_key
  target     = ["production", "preview", "development"]
  sensitive  = true
}

resource "vercel_project_environment_variable" "database_url" {
  project_id = vercel_project.specforge_ai.id
  key        = "DATABASE_URL"
  value      = var.database_url
  target     = ["production", "preview", "development"]
  sensitive  = true
}

output "project_id" {
  description = "The ID of the provisioned Vercel project"
  value       = vercel_project.specforge_ai.id
}
