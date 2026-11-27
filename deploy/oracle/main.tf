# "Deploy to Oracle Cloud" stack for התקציב שלנו (Oracle Resource Manager).
# Creates, in the family's own Oracle account (Always Free resources):
#   a network that lets the web site in (HTTPS), and one Ubuntu server that installs the app
#   by itself at first boot (scripts/bootstrap.sh). The result shows the link to open.

terraform {
  required_version = ">= 1.2"
  required_providers {
    oci    = { source = "oracle/oci" }
    random = { source = "hashicorp/random" }
  }
}

# Filled in by Resource Manager
variable "tenancy_ocid" { type = string }
variable "region" { type = string }
variable "compartment_ocid" { type = string }

variable "auto_update" {
  type        = bool
  default     = true
  description = "Install new versions of the app automatically"
}
variable "ocpus" {
  type    = number
  default = 2
}
variable "memory_in_gbs" {
  type    = number
  default = 12
}
variable "ssh_public_key" {
  type    = string
  default = ""
}
variable "repo_url" {
  type    = string
  default = "https://github.com/Gavriella92/family-budget-app.git"
}

provider "oci" {
  region = var.region
}

data "oci_identity_availability_domains" "ads" {
  compartment_id = var.tenancy_ocid
}

data "oci_core_images" "ubuntu" {
  compartment_id           = var.compartment_ocid
  operating_system         = "Canonical Ubuntu"
  operating_system_version = "22.04"
  shape                    = "VM.Standard.A1.Flex"
  sort_by                  = "TIMECREATED"
  sort_order               = "DESC"
}

# The personal code that protects the new site until the family creates its user
resource "random_string" "code" {
  length  = 8
  upper   = true
  lower   = false
  numeric = true
  special = false
}

locals {
  setup_code = "${substr(random_string.code.result, 0, 4)}-${substr(random_string.code.result, 4, 4)}"
  raw_base   = replace(trimsuffix(var.repo_url, ".git"), "https://github.com/", "https://raw.githubusercontent.com/")
  user_data  = <<-EOT
    #!/bin/bash
    export SETUP_CODE="${local.setup_code}"
    export AUTO_UPDATE=${var.auto_update ? 1 : 0}
    export REPO_URL="${var.repo_url}"
    curl -fsSL ${local.raw_base}/main/scripts/bootstrap.sh | bash
  EOT
}

# ---- network ----
resource "oci_core_vcn" "vcn" {
  compartment_id = var.compartment_ocid
  cidr_blocks    = ["10.42.0.0/16"]
  display_name   = "family-budget"
  dns_label      = "budget"
}

resource "oci_core_internet_gateway" "igw" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.vcn.id
  display_name   = "family-budget"
}

resource "oci_core_route_table" "rt" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.vcn.id
  display_name   = "family-budget"
  route_rules {
    destination       = "0.0.0.0/0"
    destination_type  = "CIDR_BLOCK"
    network_entity_id = oci_core_internet_gateway.igw.id
  }
}

resource "oci_core_security_list" "sl" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.vcn.id
  display_name   = "family-budget"
  egress_security_rules {
    destination = "0.0.0.0/0"
    protocol    = "all"
  }
  dynamic "ingress_security_rules" {
    for_each = [22, 80, 443]
    content {
      source   = "0.0.0.0/0"
      protocol = "6" # TCP
      tcp_options {
        min = ingress_security_rules.value
        max = ingress_security_rules.value
      }
    }
  }
}

resource "oci_core_subnet" "subnet" {
  compartment_id    = var.compartment_ocid
  vcn_id            = oci_core_vcn.vcn.id
  cidr_block        = "10.42.1.0/24"
  display_name      = "family-budget"
  dns_label         = "app"
  route_table_id    = oci_core_route_table.rt.id
  security_list_ids = [oci_core_security_list.sl.id]
}

# ---- the server ----
resource "oci_core_instance" "app" {
  compartment_id      = var.compartment_ocid
  availability_domain = data.oci_identity_availability_domains.ads.availability_domains[0].name
  display_name        = "family-budget"
  shape               = "VM.Standard.A1.Flex"
  shape_config {
    ocpus         = var.ocpus
    memory_in_gbs = var.memory_in_gbs
  }
  source_details {
    source_type             = "image"
    source_id               = data.oci_core_images.ubuntu.images[0].id
    boot_volume_size_in_gbs = 50
  }
  create_vnic_details {
    subnet_id        = oci_core_subnet.subnet.id
    assign_public_ip = true
  }
  metadata = merge(
    { user_data = base64encode(local.user_data) },
    var.ssh_public_key == "" ? {} : { ssh_authorized_keys = var.ssh_public_key }
  )
}

# ---- what the family needs ----
output "app_url" {
  description = "Open this link in about 15 minutes (the server installs itself first)"
  value       = "https://budget.${replace(oci_core_instance.app.public_ip, ".", "-")}.sslip.io/#code=${local.setup_code}"
}
output "setup_code" {
  value = local.setup_code
}
output "public_ip" {
  value = oci_core_instance.app.public_ip
}
