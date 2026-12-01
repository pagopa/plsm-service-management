# =============================================================================
# Aggregator Function - increment enti aggregati verso Selfcare (PROD)
# SMION-923, epica SMION-781
# =============================================================================

module "aggregator_function" {
  source = "../_modules/function_app"

  environment = merge(local.environment, {
    app_name        = "aggregator"
    instance_number = "01"
  })

  application_insights_connection_string = data.azurerm_key_vault_secret.appinsights_connection_string.value
  application_insights_key               = data.azurerm_key_vault_secret.appinsights_instrumentationkey.value

  resource_group_name = azurerm_resource_group.fn_rg.name
  tags                = local.tags

  virtual_network = {
    name                = module.azure_core_infra.common_vnet.name
    resource_group_name = module.azure_core_infra.network_resource_group_name
  }
  subnet_pep_id = module.azure_core_infra.common_pep_snet.id
  # Come crm e signature (SMION-955): sul piano e sulla subnet della function auth
  app_service_plan_id = module.auth_function.func_details.function_app.function_app.plan.id
  subnet_id           = module.auth_function.func_details.function_app.subnet.id

  health_check_path = "/api/v1/health"
  node_version      = 22
  app_settings      = merge(local.common_app_settings, local.aggregator_func_app_settings)
  slot_app_settings = merge(local.common_app_settings, local.aggregator_slot_func_app_settings)

  depends_on = [module.azure_core_infra]
}

# -----------------------------------------------------------------------------
# Role Assignments
# -----------------------------------------------------------------------------

# GitHub Actions CD identity per deploy
resource "azurerm_role_assignment" "cd_identity_website_contributor_aggregator_func" {
  scope                = module.aggregator_function.function_app_id
  role_definition_name = "Website Contributor"
  principal_id         = data.azurerm_user_assigned_identity.github_cd_identity.principal_id
}

# Key Vault Secrets User per Managed Identity della function (come in dev)
resource "azurerm_role_assignment" "aggregator_func_keyvault_reader" {
  scope                = module.azure_core_infra.common_key_vault.id
  role_definition_name = "Key Vault Secrets User"
  principal_id         = module.aggregator_function.function_app_principal_id
}
