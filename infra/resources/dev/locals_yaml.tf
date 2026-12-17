# =============================================================================
# AUTO-GENERATED — NON modificare manualmente.
# Generato il: 2026-12-16 10:44
# Per aggiornare: python3 infra/scripts/generate_locals.py --env dev
# =============================================================================

locals {

  # ────────────────────────────────────────────────────────────
  # auth_func
  # ────────────────────────────────────────────────────────────

  yaml_auth_func_app_settings = {
    MSAL_CLIENT_ID           = data.azurerm_key_vault_secret.auth_msal_client_id_dev.value
    MSAL_TENANT_ID           = data.azurerm_key_vault_secret.auth_msal_tenant_id_dev.value
    JWT_SECRET               = data.azurerm_key_vault_secret.auth_jwt_secret_dev.value
    JWT_EXPIRY_SECONDS       = "3600"
    JWT_ISSUER               = "plsm-auth-service-dev"
    JWT_AUDIENCE             = "plsm-fe-smcr-dev"
    NODE_ENV                 = "development"
    WEBSITE_RUN_FROM_PACKAGE = "1"
    MSAL_REDIRECT_URI        = "https://plsm-d-itn-fe-smcr-app-01.azurewebsites.net/api/auth/callback/microsoft"
  }

  yaml_auth_func_slot_app_settings = {
    MSAL_CLIENT_ID           = data.azurerm_key_vault_secret.auth_msal_client_id_dev.value
    MSAL_TENANT_ID           = data.azurerm_key_vault_secret.auth_msal_tenant_id_dev.value
    JWT_SECRET               = data.azurerm_key_vault_secret.auth_jwt_secret_dev.value
    JWT_EXPIRY_SECONDS       = "3600"
    JWT_ISSUER               = "plsm-auth-service-dev-staging"
    JWT_AUDIENCE             = "plsm-fe-smcr-dev-staging"
    NODE_ENV                 = "development"
    WEBSITE_RUN_FROM_PACKAGE = "1"
    MSAL_REDIRECT_URI        = "https://plsm-d-itn-fe-smcr-app-01-staging.azurewebsites.net/api/auth/callback/microsoft"
  }

  yaml_auth_func_sticky_app_setting_names = []

  # ────────────────────────────────────────────────────────────
  # fe_smcr
  # ────────────────────────────────────────────────────────────

  yaml_fe_smcr_app_settings = {
    FE_SMCR_LOGS_ENDPOINT                                 = data.azurerm_key_vault_secret.fe_smcr_logs_endpoint.value
    DATABASE_URL                                          = data.azurerm_key_vault_secret.database_url.value
    AGGREGATOR_FN_URL                                     = data.azurerm_key_vault_secret.aggregator_fn_url.value
    AGGREGATOR_FN_KEY                                     = data.azurerm_key_vault_secret.aggregator_fn_key.value
    FE_SMCR_OCP_APIM_SUBSCRIPTION_KEY_UAT                 = data.azurerm_key_vault_secret.fe_smcr_ocp_apim_subscription_key_uat.value
    FE_SMCR_API_SLACK_CALL_MANAGEMENT_HOOK_TEST           = data.azurerm_key_vault_secret.fe_smcr_api_slack_call_management_hook_test.value
    FE_SMCR_API_SLACK_CALL_MANAGEMENT_HOOK_PROD           = data.azurerm_key_vault_secret.fe_smcr_api_slack_call_management_hook_prod.value
    FE_SMCR_USERS_API_KEY                                 = data.azurerm_key_vault_secret.fe_smcr_users_api_key.value
    FE_SMCR_OCP_APIM_SUBSCRIPTION_KEY                     = data.azurerm_key_vault_secret.fe_smcr_ocp_apim_subscription_key.value
    FE_SMCR_API_KEY_INSTITUTION                           = data.azurerm_key_vault_secret.fe_smcr_api_key_institution.value
    FE_SMCR_API_KEY_PROD_GET_USERS                        = data.azurerm_key_vault_secret.fe_smcr_api_key_prod_get_users.value
    FE_SMCR_API_KEY_SERVICES                              = data.azurerm_key_vault_secret.fe_smcr_api_key_services.value
    FE_SMCR_API_KEY_PNPG                                  = data.azurerm_key_vault_secret.fe_smcr_api_key_pnpg.value
    FE_SMCR_API_KEY_FIRMA_CON_IO                          = data.azurerm_key_vault_secret.fe_smcr_api_key_firma_con_io.value
    FE_SMCR_SLACK_REPORT_HOOK                             = data.azurerm_key_vault_secret.fe_smcr_slack_report_hook.value
    FE_SMCR_SLACK_CALL_MANAGEMENT_HOOK                    = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook.value
    FE_SMCR_AZURE_STORAGE_CONNECTION_STRING               = data.azurerm_key_vault_secret.fe_smcr_azure_storage_connection_string.value
    FE_SMCR_API_KEY_FIRMA_CON_IO_SIGNER_ID                = data.azurerm_key_vault_secret.fe_smcr_api_key_firma_con_io_signer_id.value
    FE_SMCR_API_KEY_CERTIFICATI                           = data.azurerm_key_vault_secret.fe_smcr_api_key_certificati.value
    FE_SMCR_API_KEY_FIRMA_CON_IO_OUTCOME_NOTIFICATION     = data.azurerm_key_vault_secret.fe_smcr_api_key_firma_con_io_outcome_notification.value
    WEBHOOK_MANUAL_STORAGE                                = data.azurerm_key_vault_secret.fe_smcr_webhook_manual_storage.value
    STORAGE_TOKEN                                         = data.azurerm_key_vault_secret.fe_smcr_storage_token.value
    SLACK_CALL_MANAGEMENT_HOOK_TEST                       = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook_test.value
    SLACK_CALL_MANAGEMENT_HOOK_PROD                       = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook_prod.value
    SLACK_CALL_MANAGEMENT_HOOK_PROD_SELFCARE              = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook_prod_selfcare.value
    ONBOARDING_BASE_PATH_UAT                              = data.azurerm_key_vault_secret.fe_smcr_onboarding_base_path_uat.value
    FE_SMCR_CRM_API_URL                                   = data.azurerm_key_vault_secret.fe_smcr_crm_api_url.value
    FE_SMCR_CRM_API_KEY                                   = data.azurerm_key_vault_secret.fe_smcr_crm_api_key.value
    DB_HOST                                               = azurerm_key_vault_secret.db_host.value
    DB_USER                                               = azurerm_key_vault_secret.postgres_username.value
    DB_PASSWORD_B64                                       = azurerm_key_vault_secret.db_password_b64.value
    FE_SMCR_AZURE_STORAGE_CONTAINER                       = "selfcare"
    FE_SMCR_AZURE_STORAGE_ONBOARDING_PRODUCTS_BLOB_PREFIX = "Selfcare_onboarding_mensili_"
    FE_SMCR_AZURE_STORAGE_CONTAINER_FIRMA_CON_IO          = data.azurerm_key_vault_secret.fe_smcr_azure_storage_container_firma_con_io.value
    FE_SMCR_AZURE_STORAGE_FIRMA_CON_IO_BLOB_PREFIX        = data.azurerm_key_vault_secret.fe_smcr_azure_storage_firma_con_io_blob_prefix.value
    FE_SMCR_API_KEY_SUBSCRIPTION_KEY_BILLING_PORTAL       = data.azurerm_key_vault_secret.fe_smcr_api_key_subscription_key_billing_portal.value
    FE_SMCR_AZURE_STORAGE_CONTAINER_WALLET                = data.azurerm_key_vault_secret.fe_smcr_azure_storage_container_wallet.value
    FE_SMCR_AZURE_STORAGE_WALLET_BLOB_PREFIX              = data.azurerm_key_vault_secret.fe_smcr_azure_storage_wallet_blob_prefix.value
    FE_SMCR_API_KEY_UTENTI_IO                             = data.azurerm_key_vault_secret.fe_smcr_api_key_utenti_io.value
    SIGNATURE_FN_URL                                      = data.azurerm_key_vault_secret.signature_fn_url.value
    SIGNATURE_FN_KEY                                      = data.azurerm_key_vault_secret.signature_fn_key.value
    DB_NAME                                               = "dbsmcr"
    DB_TABLE                                              = "dbsmcr"
    DB_PORT                                               = "5432"
    DB_SSL                                                = "true"
    GET_INFOCAMERE                                        = "external/internal/v1/infocamere-pdnd/institution/"
    GET_INSTITUTION                                       = "external/support/v1/institutions"
    GET_IPA                                               = "external/internal/v1/institutions/"
    GET_IPA_UO                                            = "external/internal/v1/uo/"
    GET_IPA_AOO                                           = "external/internal/v1/aoo/"
    GET_STATUS                                            = "external/support/v1/onboarding/institutionOnboardings"
    GET_USERS_PATH                                        = "external/v2/users"
    ONBOARDING_BASE_PATH                                  = "https://api.selfcare.pagopa.it/"
    PDND_ENV                                              = data.azurerm_key_vault_secret.fe_smcr_pdnd_env.value
    PDND_CLIENT_ID                                        = data.azurerm_key_vault_secret.fe_smcr_pdnd_client_id.value
    PDND_CLIENT_ASSERTION_KID                             = data.azurerm_key_vault_secret.fe_smcr_pdnd_client_assertion_kid.value
    PDND_CLIENT_ASSERTION_AUDIENCE                        = data.azurerm_key_vault_secret.fe_smcr_pdnd_client_assertion_audience.value
    PDND_AUTH_TOKEN_URL                                   = data.azurerm_key_vault_secret.fe_smcr_pdnd_auth_token_url.value
    PDND_API_BASE_URL                                     = data.azurerm_key_vault_secret.fe_smcr_pdnd_api_base_url.value
    PDND_CLIENT_ASSERTION_PRIVATE_KEY                     = data.azurerm_key_vault_secret.fe_smcr_pdnd_client_assertion_private_key.value
    PDND_DPOP_PRIVATE_KEY                                 = data.azurerm_key_vault_secret.fe_smcr_pdnd_dpop_private_key.value
    PDND_CLIENT_ASSERTION_TTL_SECONDS                     = data.azurerm_key_vault_secret.fe_smcr_pdnd_client_assertion_ttl_seconds.value
    PDND_TOKEN_REFRESH_MARGIN_SECONDS                     = data.azurerm_key_vault_secret.fe_smcr_pdnd_token_refresh_margin_seconds.value
    PDND_REQUEST_TIMEOUT_MS                               = data.azurerm_key_vault_secret.fe_smcr_pdnd_request_timeout_ms.value
    UPLOAD                                                = "external/internal/v1/onboarding/"
    TEST_ENDPOINT                                         = "mytestendpoint"
    NEXT_PUBLIC_APP_URL                                   = "https://plsm-d-itn-fe-smcr-app-01.azurewebsites.net"
    NEXT_PUBLIC_POST_LOGIN_REDIRECT                       = "https://plsm-d-itn-fe-smcr-app-01.azurewebsites.net"
    AUTH_FUNCTION_BASE_URL                                = "https://plsm-d-itn-auth-func-01.azurewebsites.net"
    AUTH_JWT_SECRET                                       = data.azurerm_key_vault_secret.auth_jwt_secret_dev.value
    AUTH_JWT_ISSUER                                       = "plsm-auth-service-dev"
    AUTH_JWT_AUDIENCE                                     = "plsm-fe-smcr-dev"
  }

  yaml_fe_smcr_slot_app_settings = {
    FE_SMCR_LOGS_ENDPOINT                                 = data.azurerm_key_vault_secret.fe_smcr_logs_endpoint.value
    DATABASE_URL                                          = data.azurerm_key_vault_secret.database_url.value
    AGGREGATOR_FN_URL                                     = data.azurerm_key_vault_secret.aggregator_fn_url.value
    AGGREGATOR_FN_KEY                                     = data.azurerm_key_vault_secret.aggregator_fn_key.value
    FE_SMCR_OCP_APIM_SUBSCRIPTION_KEY_UAT                 = data.azurerm_key_vault_secret.fe_smcr_ocp_apim_subscription_key_uat.value
    FE_SMCR_API_SLACK_CALL_MANAGEMENT_HOOK_TEST           = data.azurerm_key_vault_secret.fe_smcr_api_slack_call_management_hook_test.value
    FE_SMCR_API_SLACK_CALL_MANAGEMENT_HOOK_PROD           = data.azurerm_key_vault_secret.fe_smcr_api_slack_call_management_hook_prod.value
    FE_SMCR_USERS_API_KEY                                 = data.azurerm_key_vault_secret.fe_smcr_users_api_key.value
    FE_SMCR_OCP_APIM_SUBSCRIPTION_KEY                     = data.azurerm_key_vault_secret.fe_smcr_ocp_apim_subscription_key.value
    FE_SMCR_API_KEY_INSTITUTION                           = data.azurerm_key_vault_secret.fe_smcr_api_key_institution.value
    FE_SMCR_API_KEY_PROD_GET_USERS                        = data.azurerm_key_vault_secret.fe_smcr_api_key_prod_get_users.value
    FE_SMCR_API_KEY_SERVICES                              = data.azurerm_key_vault_secret.fe_smcr_api_key_services.value
    FE_SMCR_API_KEY_PNPG                                  = data.azurerm_key_vault_secret.fe_smcr_api_key_pnpg.value
    FE_SMCR_API_KEY_FIRMA_CON_IO                          = data.azurerm_key_vault_secret.fe_smcr_api_key_firma_con_io.value
    FE_SMCR_SLACK_REPORT_HOOK                             = data.azurerm_key_vault_secret.fe_smcr_slack_report_hook.value
    FE_SMCR_SLACK_CALL_MANAGEMENT_HOOK                    = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook.value
    FE_SMCR_AZURE_STORAGE_CONNECTION_STRING               = data.azurerm_key_vault_secret.fe_smcr_azure_storage_connection_string.value
    FE_SMCR_API_KEY_FIRMA_CON_IO_SIGNER_ID                = data.azurerm_key_vault_secret.fe_smcr_api_key_firma_con_io_signer_id.value
    FE_SMCR_API_KEY_CERTIFICATI                           = data.azurerm_key_vault_secret.fe_smcr_api_key_certificati.value
    FE_SMCR_API_KEY_FIRMA_CON_IO_OUTCOME_NOTIFICATION     = data.azurerm_key_vault_secret.fe_smcr_api_key_firma_con_io_outcome_notification.value
    WEBHOOK_MANUAL_STORAGE                                = data.azurerm_key_vault_secret.fe_smcr_webhook_manual_storage.value
    STORAGE_TOKEN                                         = data.azurerm_key_vault_secret.fe_smcr_storage_token.value
    SLACK_CALL_MANAGEMENT_HOOK_TEST                       = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook_test.value
    SLACK_CALL_MANAGEMENT_HOOK_PROD                       = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook_prod.value
    SLACK_CALL_MANAGEMENT_HOOK_PROD_SELFCARE              = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook_prod_selfcare.value
    ONBOARDING_BASE_PATH_UAT                              = data.azurerm_key_vault_secret.fe_smcr_onboarding_base_path_uat.value
    FE_SMCR_CRM_API_URL                                   = data.azurerm_key_vault_secret.fe_smcr_crm_api_url.value
    FE_SMCR_CRM_API_KEY                                   = data.azurerm_key_vault_secret.fe_smcr_crm_api_key.value
    DB_HOST                                               = azurerm_key_vault_secret.db_host.value
    DB_USER                                               = azurerm_key_vault_secret.postgres_username.value
    DB_PASSWORD_B64                                       = azurerm_key_vault_secret.db_password_b64.value
    FE_SMCR_AZURE_STORAGE_CONTAINER                       = "selfcare"
    FE_SMCR_AZURE_STORAGE_ONBOARDING_PRODUCTS_BLOB_PREFIX = "Selfcare_onboarding_mensili_"
    FE_SMCR_AZURE_STORAGE_CONTAINER_FIRMA_CON_IO          = data.azurerm_key_vault_secret.fe_smcr_azure_storage_container_firma_con_io.value
    FE_SMCR_AZURE_STORAGE_FIRMA_CON_IO_BLOB_PREFIX        = data.azurerm_key_vault_secret.fe_smcr_azure_storage_firma_con_io_blob_prefix.value
    FE_SMCR_API_KEY_SUBSCRIPTION_KEY_BILLING_PORTAL       = data.azurerm_key_vault_secret.fe_smcr_api_key_subscription_key_billing_portal.value
    FE_SMCR_AZURE_STORAGE_CONTAINER_WALLET                = data.azurerm_key_vault_secret.fe_smcr_azure_storage_container_wallet.value
    FE_SMCR_AZURE_STORAGE_WALLET_BLOB_PREFIX              = data.azurerm_key_vault_secret.fe_smcr_azure_storage_wallet_blob_prefix.value
    FE_SMCR_API_KEY_UTENTI_IO                             = data.azurerm_key_vault_secret.fe_smcr_api_key_utenti_io.value
    SIGNATURE_FN_URL                                      = data.azurerm_key_vault_secret.signature_fn_url.value
    SIGNATURE_FN_KEY                                      = data.azurerm_key_vault_secret.signature_fn_key.value
    DB_NAME                                               = "dbsmcr"
    DB_TABLE                                              = "dbsmcr"
    DB_PORT                                               = "5432"
    DB_SSL                                                = "true"
    GET_INFOCAMERE                                        = "external/internal/v1/infocamere-pdnd/institution/"
    GET_INSTITUTION                                       = "external/support/v1/institutions"
    GET_IPA                                               = "external/internal/v1/institutions/"
    GET_IPA_UO                                            = "external/internal/v1/uo/"
    GET_IPA_AOO                                           = "external/internal/v1/aoo/"
    GET_STATUS                                            = "external/support/v1/onboarding/institutionOnboardings"
    GET_USERS_PATH                                        = "external/v2/users"
    ONBOARDING_BASE_PATH                                  = "https://api.selfcare.pagopa.it/"
    PDND_ENV                                              = data.azurerm_key_vault_secret.fe_smcr_pdnd_env.value
    PDND_CLIENT_ID                                        = data.azurerm_key_vault_secret.fe_smcr_pdnd_client_id.value
    PDND_CLIENT_ASSERTION_KID                             = data.azurerm_key_vault_secret.fe_smcr_pdnd_client_assertion_kid.value
    PDND_CLIENT_ASSERTION_AUDIENCE                        = data.azurerm_key_vault_secret.fe_smcr_pdnd_client_assertion_audience.value
    PDND_AUTH_TOKEN_URL                                   = data.azurerm_key_vault_secret.fe_smcr_pdnd_auth_token_url.value
    PDND_API_BASE_URL                                     = data.azurerm_key_vault_secret.fe_smcr_pdnd_api_base_url.value
    PDND_CLIENT_ASSERTION_PRIVATE_KEY                     = data.azurerm_key_vault_secret.fe_smcr_pdnd_client_assertion_private_key.value
    PDND_DPOP_PRIVATE_KEY                                 = data.azurerm_key_vault_secret.fe_smcr_pdnd_dpop_private_key.value
    PDND_CLIENT_ASSERTION_TTL_SECONDS                     = data.azurerm_key_vault_secret.fe_smcr_pdnd_client_assertion_ttl_seconds.value
    PDND_TOKEN_REFRESH_MARGIN_SECONDS                     = data.azurerm_key_vault_secret.fe_smcr_pdnd_token_refresh_margin_seconds.value
    PDND_REQUEST_TIMEOUT_MS                               = data.azurerm_key_vault_secret.fe_smcr_pdnd_request_timeout_ms.value
    UPLOAD                                                = "external/internal/v1/onboarding/"
    TEST_ENDPOINT                                         = "mytestendpoint"
    NEXT_PUBLIC_APP_URL                                   = "https://plsm-d-itn-fe-smcr-app-01-staging.azurewebsites.net"
    NEXT_PUBLIC_POST_LOGIN_REDIRECT                       = "https://plsm-d-itn-fe-smcr-app-01-staging.azurewebsites.net"
    AUTH_FUNCTION_BASE_URL                                = "https://plsm-d-itn-auth-func-01-staging.azurewebsites.net"
    AUTH_JWT_SECRET                                       = data.azurerm_key_vault_secret.auth_jwt_secret_dev.value
    AUTH_JWT_ISSUER                                       = "plsm-auth-service-dev-staging"
    AUTH_JWT_AUDIENCE                                     = "plsm-fe-smcr-dev-staging"
  }

  yaml_fe_smcr_sticky_app_setting_names = []

  # ────────────────────────────────────────────────────────────
  # aggregator_func
  # ────────────────────────────────────────────────────────────

  yaml_aggregator_func_app_settings = {
    SELC_AGGREGATION_INCREMENT_URL     = "https://api.selfcare.pagopa.it/external/internal/v1/onboarding/aggregation/increment"
    SELC_AGGREGATION_INCREMENT_API_KEY = data.azurerm_key_vault_secret.fa_aggregator_api_key_aggregation_increment.value
    AGGREGATOR_INCREMENT_MODE          = "mock"
    NODE_ENV                           = "development"
    WEBSITE_RUN_FROM_PACKAGE           = "1"
  }

  yaml_aggregator_func_slot_app_settings = local.yaml_aggregator_func_app_settings

  yaml_aggregator_func_sticky_app_setting_names = []

  # ────────────────────────────────────────────────────────────────
  # Metadati ambiente
  # ────────────────────────────────────────────────────────────────

  yaml_environment = {
    prefix          = "plsm"
    env_short       = "d"
    location        = "italynorth"
    instance_number = "01"
  }

  yaml_tags = {
    CostCenter     = "TS310 - PAGAMENTI & SERVIZI"
    CreatedBy      = "Terraform"
    Environment    = "Dev"
    Owner          = "PLSM"
    ManagementTeam = "Service Management"
    Source         = "https://github.com/pagopa/plsm-service-management/tree/main"
  }
}
