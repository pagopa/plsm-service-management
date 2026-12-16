# =============================================================================
# AUTO-GENERATED — NON modificare manualmente.
# Generato il: 2026-12-16 10:44
# Per aggiornare: python3 infra/scripts/generate_locals.py --env dev
# =============================================================================

data "azurerm_key_vault_secret" "aggregator_fn_key" {
  name         = "aggregator-fn-key"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "aggregator_fn_url" {
  name         = "aggregator-fn-url"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "auth_jwt_secret_dev" {
  name         = "auth-jwt-secret-dev"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "auth_msal_client_id_dev" {
  name         = "auth-msal-client-id-dev"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "auth_msal_tenant_id_dev" {
  name         = "auth-msal-tenant-id-dev"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "database_url" {
  name         = "database-url"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fa_aggregator_api_key_aggregation_increment" {
  name         = "fa-aggregator-api-key-aggregation-increment"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_key_certificati" {
  name         = "fe-smcr-api-key-certificati"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_key_firma_con_io" {
  name         = "fe-smcr-api-key-firma-con-io"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_key_firma_con_io_outcome_notification" {
  name         = "fe-smcr-api-key-firma-con-io-outcome-notification"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_key_firma_con_io_signer_id" {
  name         = "fe-smcr-api-key-firma-con-io-signer-id"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_key_institution" {
  name         = "fe-smcr-api-key-institution"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_key_pnpg" {
  name         = "fe-smcr-api-key-pnpg"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_key_prod_get_users" {
  name         = "fe-smcr-api-key-prod-get-users"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_key_services" {
  name         = "fe-smcr-api-key-services"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_key_subscription_key_billing_portal" {
  name         = "fe-smcr-api-key-subscription-key-billing-portal"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_key_utenti_io" {
  name         = "fe-smcr-api-key-utenti-io"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_slack_call_management_hook_prod" {
  name         = "fe-smcr-api-slack-call-management-hook-prod"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_api_slack_call_management_hook_test" {
  name         = "fe-smcr-api-slack-call-management-hook-test"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_azure_storage_connection_string" {
  name         = "fe-smcr-azure-storage-connection-string"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_azure_storage_container_firma_con_io" {
  name         = "fe-smcr-azure-storage-container-firma-con-io"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_azure_storage_container_wallet" {
  name         = "fe-smcr-azure-storage-container-wallet"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_azure_storage_firma_con_io_blob_prefix" {
  name         = "fe-smcr-azure-storage-firma-con-io-blob-prefix"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_azure_storage_wallet_blob_prefix" {
  name         = "fe-smcr-azure-storage-wallet-blob-prefix"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_crm_api_key" {
  name         = "fe-smcr-crm-api-key"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_crm_api_url" {
  name         = "fe-smcr-crm-api-url"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_logs_endpoint" {
  name         = "fe-smcr-logs-endpoint"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_ocp_apim_subscription_key" {
  name         = "fe-smcr-ocp-apim-subscription-key"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_ocp_apim_subscription_key_uat" {
  name         = "fe-smcr-ocp-apim-subscription-key-uat"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_onboarding_base_path_uat" {
  name         = "fe-smcr-onboarding-base-path-uat"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_pdnd_api_base_url" {
  name         = "fe-smcr-pdnd-api-base-url"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_pdnd_auth_token_url" {
  name         = "fe-smcr-pdnd-auth-token-url"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_pdnd_client_assertion_audience" {
  name         = "fe-smcr-pdnd-client-assertion-audience"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_pdnd_client_assertion_kid" {
  name         = "fe-smcr-pdnd-client-assertion-kid"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_pdnd_client_assertion_private_key" {
  name         = "fe-smcr-pdnd-client-assertion-private-key"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_pdnd_client_assertion_ttl_seconds" {
  name         = "fe-smcr-pdnd-client-assertion-ttl-seconds"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_pdnd_client_id" {
  name         = "fe-smcr-pdnd-client-id"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_pdnd_dpop_private_key" {
  name         = "fe-smcr-pdnd-dpop-private-key"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_pdnd_env" {
  name         = "fe-smcr-pdnd-env"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_pdnd_request_timeout_ms" {
  name         = "fe-smcr-pdnd-request-timeout-ms"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_pdnd_token_refresh_margin_seconds" {
  name         = "fe-smcr-pdnd-token-refresh-margin-seconds"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_slack_call_management_hook" {
  name         = "fe-smcr-slack-call-management-hook"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_slack_call_management_hook_prod" {
  name         = "fe-smcr-slack-call-management-hook-prod"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_slack_call_management_hook_prod_selfcare" {
  name         = "fe-smcr-slack-call-management-hook-prod-selfcare"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_slack_call_management_hook_test" {
  name         = "fe-smcr-slack-call-management-hook-test"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_slack_report_hook" {
  name         = "fe-smcr-slack-report-hook"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_storage_token" {
  name         = "fe-smcr-storage-token"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_users_api_key" {
  name         = "fe-smcr-users-api-key"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "fe_smcr_webhook_manual_storage" {
  name         = "fe-smcr-webhook-manual-storage"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "signature_fn_key" {
  name         = "signature-fn-key"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}

data "azurerm_key_vault_secret" "signature_fn_url" {
  name         = "signature-fn-url"
  key_vault_id = data.azurerm_key_vault.common_kv.id
}
