# =============================================================================
# AUTO-GENERATED — NON modificare manualmente.
# Generato il: 2026-12-16 10:44
# Per aggiornare: python3 infra/scripts/generate_locals.py --env prod
# =============================================================================

locals {

  # ────────────────────────────────────────────────────────────
  # common_app_settings
  # ────────────────────────────────────────────────────────────

  yaml_common_app_settings = {
    DiagnosticServices_EXTENSION_VERSION            = "~3"
    InstrumentationEngine_EXTENSION_VERSION         = "disabled"
    SnapshotDebugger_EXTENSION_VERSION              = "disabled"
    XDT_MicrosoftApplicationInsights_BaseExtensions = "disabled"
    XDT_MicrosoftApplicationInsights_Mode           = "recommended"
    XDT_MicrosoftApplicationInsights_PreemptSdk     = "disabled"
    TIMEOUT_DELAY                                   = "300"
  }

  yaml_common_slot_app_settings = local.yaml_common_app_settings

  yaml_common_sticky_app_setting_names = []

  # ────────────────────────────────────────────────────────────
  # certificates
  # ────────────────────────────────────────────────────────────

  yaml_certificates_func_app_settings = {
    DB_NAME       = "certificates"
    DB_TABLE      = "certificates"
    DB_PORT       = "5432"
    DB_SSL        = "true"
    DB_HOST       = data.azurerm_key_vault_secret.db_host.value
    DB_USER       = data.azurerm_key_vault_secret.db_user.value
    DB_PASSWORD   = data.azurerm_key_vault_secret.db_password.value
    SMTP_HOST     = "smtp.gmail.com"
    SMTP_PORT     = "587"
    SMTP_SECURE   = "false"
    SMTP_USERNAME = "noreply@pagopa.it"
    FROM_EMAIL    = "noreply@pagopa.it"
    ALERT_EMAIL   = "io-service-management@pagopa.it"
    API_KEY       = data.azurerm_key_vault_secret.fe_cert_api_key.value
    SMTP_PASSWORD = data.azurerm_key_vault_secret.askmebot_smtp_password.value
  }

  yaml_certificates_func_slot_app_settings = local.yaml_certificates_func_app_settings

  yaml_certificates_func_sticky_app_setting_names = []

  # ────────────────────────────────────────────────────────────
  # onboarding
  # ────────────────────────────────────────────────────────────

  yaml_onboarding_func_app_settings = {
    CONTRACTS_TOPIC_CONSUMER_GROUP        = "$Default"
    CONTRACTS_TOPIC_NAME                  = "sc-contracts"
    ENDPOINT_GET_INSTITUTION_FROM_TAXCODE = "https://api.selfcare.pagopa.it/external/v2/institutions/?taxCode="
    CONTRACTS_CONSUMER_CONNECTION_STRING  = data.azurerm_key_vault_secret.sc_contracts_conn_string.value
    SLACK_WEBHOOK_LOG                     = data.azurerm_key_vault_secret.slack_webhook_log.value
    SLACK_WEBHOOK_ONBOARDING_IO           = data.azurerm_key_vault_secret.slack_webhook_onboarding_io.value
    SLACK_WEBHOOK_ONBOARDING_IO_PREMIUM   = data.azurerm_key_vault_secret.slack_webhook_onboarding_io_premium.value
    SLACK_WEBHOOK_ONBOARDING_PN           = data.azurerm_key_vault_secret.slack_webhook_onboarding_pn.value
    SLACK_WEBHOOK_ONBOARDING_INTEROP      = data.azurerm_key_vault_secret.slack_webhook_onboarding_interop.value
    SLACK_WEBHOOK_ONBOARDING_PAGOPA       = data.azurerm_key_vault_secret.slack_webhook_onboarding_pagopa.value
    OCP_APIM_SUBSCRIPTION_KEY             = data.azurerm_key_vault_secret.ocp_apim_subscription_key.value
  }

  yaml_onboarding_func_slot_app_settings = {
    CONTRACTS_TOPIC_CONSUMER_GROUP        = "$Default"
    CONTRACTS_TOPIC_NAME                  = "sc-contracts"
    ENDPOINT_GET_INSTITUTION_FROM_TAXCODE = "https://api.selfcare.pagopa.it/external/v2/institutions/?taxCode="
    CONTRACTS_CONSUMER_CONNECTION_STRING  = data.azurerm_key_vault_secret.sc_contracts_conn_string.value
    SLACK_WEBHOOK_LOG                     = data.azurerm_key_vault_secret.slack_webhook_log.value
    SLACK_WEBHOOK_ONBOARDING_IO           = data.azurerm_key_vault_secret.slack_webhook_onboarding_io.value
    SLACK_WEBHOOK_ONBOARDING_IO_PREMIUM   = data.azurerm_key_vault_secret.slack_webhook_onboarding_io_premium.value
    SLACK_WEBHOOK_ONBOARDING_PN           = data.azurerm_key_vault_secret.slack_webhook_onboarding_pn.value
    SLACK_WEBHOOK_ONBOARDING_INTEROP      = data.azurerm_key_vault_secret.slack_webhook_onboarding_interop.value
    SLACK_WEBHOOK_ONBOARDING_PAGOPA       = data.azurerm_key_vault_secret.slack_webhook_onboarding_pagopa.value
    OCP_APIM_SUBSCRIPTION_KEY             = data.azurerm_key_vault_secret.ocp_apim_subscription_key.value
    FE_SMCR_OCP_APIM_SUBSCRIPTION_KEY     = data.azurerm_key_vault_secret.FE_SMCR_OCP_APIM_SUBSCRIPTION_KEY.value
  }

  yaml_onboarding_func_sticky_app_setting_names = []

  # ────────────────────────────────────────────────────────────
  # auth_func
  # ────────────────────────────────────────────────────────────

  yaml_auth_func_app_settings = {
    MSAL_CLIENT_ID           = data.azurerm_key_vault_secret.auth_msal_client_id.value
    MSAL_TENANT_ID           = data.azurerm_key_vault_secret.auth_msal_tenant_id.value
    JWT_SECRET               = data.azurerm_key_vault_secret.auth_jwt_secret.value
    JWT_EXPIRY_SECONDS       = "3600"
    JWT_ISSUER               = "plsm-auth-service"
    JWT_AUDIENCE             = "plsm-fe-smcr"
    NODE_ENV                 = "production"
    WEBSITE_RUN_FROM_PACKAGE = "1"
    MSAL_REDIRECT_URI        = "https://plsm-p-itn-fe-smcr-app-01.azurewebsites.net/api/auth/callback/microsoft"
  }

  yaml_auth_func_slot_app_settings = {
    MSAL_CLIENT_ID           = data.azurerm_key_vault_secret.auth_msal_client_id.value
    MSAL_TENANT_ID           = data.azurerm_key_vault_secret.auth_msal_tenant_id.value
    JWT_SECRET               = data.azurerm_key_vault_secret.auth_jwt_secret.value
    JWT_EXPIRY_SECONDS       = "3600"
    JWT_ISSUER               = "plsm-auth-service-staging"
    JWT_AUDIENCE             = "plsm-fe-smcr-staging"
    NODE_ENV                 = "production"
    WEBSITE_RUN_FROM_PACKAGE = "1"
    MSAL_REDIRECT_URI        = "https://plsm-p-itn-fe-smcr-app-01-staging.azurewebsites.net/api/auth/callback/microsoft"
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
    FE_SMCR_API_SLACK_CALL_MANAGEMENT_HOOK_PROD_SELFCARE  = data.azurerm_key_vault_secret.fe_smcr_api_slack_call_management_hook_prod_selfcare.value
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
    FE_SMCR_API_KEY_INSTITUTION_UAT                       = data.azurerm_key_vault_secret.fe_smcr_api_key_institution_uat.value
    FE_SMCR_API_KEY_CERTIFICATI                           = data.azurerm_key_vault_secret.fe_smcr_api_key_certificati.value
    FE_SMCR_API_KEY_FIRMA_CON_IO_OUTCOME_NOTIFICATION     = data.azurerm_key_vault_secret.fe_smcr_api_key_firma_con_io_outcome_notification.value
    WEBHOOK_MANUAL_STORAGE                                = data.azurerm_key_vault_secret.fe_smcr_webhook_manual_storage.value
    STORAGE_TOKEN                                         = data.azurerm_key_vault_secret.fe_smcr_storage_token.value
    DB_HOST                                               = data.azurerm_key_vault_secret.db_host.value
    DB_USER                                               = data.azurerm_key_vault_secret.db_user.value
    DB_PASSWORD_B64                                       = data.azurerm_key_vault_secret.db_password_b64.value
    SLACK_CALL_MANAGEMENT_HOOK_TEST                       = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook_test.value
    SLACK_CALL_MANAGEMENT_HOOK_PROD                       = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook_prod.value
    ONBOARDING_BASE_PATH_UAT                              = data.azurerm_key_vault_secret.fe_smcr_onboarding_base_path_uat.value
    FE_SMCR_CRM_API_URL                                   = data.azurerm_key_vault_secret.fe_smcr_crm_api_url.value
    FE_SMCR_CRM_API_KEY                                   = data.azurerm_key_vault_secret.fe_smcr_crm_api_key.value
    FE_SMCR_AZURE_STORAGE_CONTAINER                       = "selfcare"
    FE_SMCR_AZURE_STORAGE_ONBOARDING_PRODUCTS_BLOB_PREFIX = "Selfcare_onboarding_mensili_"
    FE_SMCR_AZURE_STORAGE_CONTAINER_FIRMA_CON_IO          = data.azurerm_key_vault_secret.fe_smcr_azure_storage_container_firma_con_io.value
    FE_SMCR_AZURE_STORAGE_FIRMA_CON_IO_BLOB_PREFIX        = data.azurerm_key_vault_secret.fe_smcr_azure_storage_firma_con_io_blob_prefix.value
    FE_SMCR_API_KEY_SUBSCRIPTION_KEY_BILLING_PORTAL       = data.azurerm_key_vault_secret.fe_smcr_api_key_subscription_key_billing_portal.value
    FE_SMCR_AZURE_STORAGE_CONTAINER_WALLET                = data.azurerm_key_vault_secret.fe_smcr_azure_storage_container_wallet.value
    FE_SMCR_AZURE_STORAGE_WALLET_BLOB_PREFIX              = data.azurerm_key_vault_secret.fe_smcr_azure_storage_wallet_blob_prefix.value
    FE_SMCR_API_KEY_UTENTI_IO                             = data.azurerm_key_vault_secret.fe_smcr_api_key_utenti_io.value
    SIGNATURE_FN_URL                                      = "https://plsm-p-itn-sig-func-01.azurewebsites.net"
    SIGNATURE_FN_KEY                                      = data.azurerm_key_vault_secret.fe_smcr_signature_fn_key.value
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
    UPLOAD                                                = "external/internal/v1/onboarding"
    TEST_ENDPOINT                                         = "mytestendpoint"
    NEXT_PUBLIC_APP_URL                                   = "https://plsm-p-itn-fe-smcr-app-01.azurewebsites.net"
    NEXT_PUBLIC_POST_LOGIN_REDIRECT                       = "https://plsm-p-itn-fe-smcr-app-01.azurewebsites.net"
    AUTH_FUNCTION_BASE_URL                                = "https://plsm-p-itn-auth-func-01.azurewebsites.net"
    AUTH_JWT_SECRET                                       = data.azurerm_key_vault_secret.auth_jwt_secret.value
    AUTH_JWT_ISSUER                                       = "plsm-auth-service"
    AUTH_JWT_AUDIENCE                                     = "plsm-fe-smcr"
  }

  yaml_fe_smcr_slot_app_settings = {
    FE_SMCR_LOGS_ENDPOINT                                 = data.azurerm_key_vault_secret.fe_smcr_logs_endpoint.value
    DATABASE_URL                                          = data.azurerm_key_vault_secret.database_url.value
    AGGREGATOR_FN_URL                                     = data.azurerm_key_vault_secret.aggregator_fn_url.value
    AGGREGATOR_FN_KEY                                     = data.azurerm_key_vault_secret.aggregator_fn_key.value
    FE_SMCR_OCP_APIM_SUBSCRIPTION_KEY_UAT                 = data.azurerm_key_vault_secret.fe_smcr_ocp_apim_subscription_key_uat.value
    FE_SMCR_API_SLACK_CALL_MANAGEMENT_HOOK_TEST           = data.azurerm_key_vault_secret.fe_smcr_api_slack_call_management_hook_test.value
    FE_SMCR_API_SLACK_CALL_MANAGEMENT_HOOK_PROD           = data.azurerm_key_vault_secret.fe_smcr_api_slack_call_management_hook_prod.value
    FE_SMCR_API_SLACK_CALL_MANAGEMENT_HOOK_PROD_SELFCARE  = data.azurerm_key_vault_secret.fe_smcr_api_slack_call_management_hook_prod_selfcare.value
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
    FE_SMCR_API_KEY_INSTITUTION_UAT                       = data.azurerm_key_vault_secret.fe_smcr_api_key_institution_uat.value
    FE_SMCR_API_KEY_CERTIFICATI                           = data.azurerm_key_vault_secret.fe_smcr_api_key_certificati.value
    FE_SMCR_API_KEY_FIRMA_CON_IO_OUTCOME_NOTIFICATION     = data.azurerm_key_vault_secret.fe_smcr_api_key_firma_con_io_outcome_notification.value
    WEBHOOK_MANUAL_STORAGE                                = data.azurerm_key_vault_secret.fe_smcr_webhook_manual_storage.value
    STORAGE_TOKEN                                         = data.azurerm_key_vault_secret.fe_smcr_storage_token.value
    DB_HOST                                               = data.azurerm_key_vault_secret.db_host.value
    DB_USER                                               = data.azurerm_key_vault_secret.db_user.value
    DB_PASSWORD_B64                                       = data.azurerm_key_vault_secret.db_password_b64.value
    SLACK_CALL_MANAGEMENT_HOOK_TEST                       = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook_test.value
    SLACK_CALL_MANAGEMENT_HOOK_PROD                       = data.azurerm_key_vault_secret.fe_smcr_slack_call_management_hook_prod.value
    ONBOARDING_BASE_PATH_UAT                              = data.azurerm_key_vault_secret.fe_smcr_onboarding_base_path_uat.value
    FE_SMCR_CRM_API_URL                                   = data.azurerm_key_vault_secret.fe_smcr_crm_api_url.value
    FE_SMCR_CRM_API_KEY                                   = data.azurerm_key_vault_secret.fe_smcr_crm_api_key.value
    FE_SMCR_AZURE_STORAGE_CONTAINER                       = "selfcare"
    FE_SMCR_AZURE_STORAGE_ONBOARDING_PRODUCTS_BLOB_PREFIX = "Selfcare_onboarding_mensili_"
    FE_SMCR_AZURE_STORAGE_CONTAINER_FIRMA_CON_IO          = data.azurerm_key_vault_secret.fe_smcr_azure_storage_container_firma_con_io.value
    FE_SMCR_AZURE_STORAGE_FIRMA_CON_IO_BLOB_PREFIX        = data.azurerm_key_vault_secret.fe_smcr_azure_storage_firma_con_io_blob_prefix.value
    FE_SMCR_API_KEY_SUBSCRIPTION_KEY_BILLING_PORTAL       = data.azurerm_key_vault_secret.fe_smcr_api_key_subscription_key_billing_portal.value
    FE_SMCR_AZURE_STORAGE_CONTAINER_WALLET                = data.azurerm_key_vault_secret.fe_smcr_azure_storage_container_wallet.value
    FE_SMCR_AZURE_STORAGE_WALLET_BLOB_PREFIX              = data.azurerm_key_vault_secret.fe_smcr_azure_storage_wallet_blob_prefix.value
    FE_SMCR_API_KEY_UTENTI_IO                             = data.azurerm_key_vault_secret.fe_smcr_api_key_utenti_io.value
    SIGNATURE_FN_URL                                      = "https://plsm-p-itn-sig-func-01-staging.azurewebsites.net"
    SIGNATURE_FN_KEY                                      = data.azurerm_key_vault_secret.fe_smcr_signature_fn_key.value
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
    UPLOAD                                                = "external/internal/v1/onboarding"
    TEST_ENDPOINT                                         = "mytestendpoint"
    NEXT_PUBLIC_APP_URL                                   = "https://plsm-p-itn-fe-smcr-app-01-staging.azurewebsites.net"
    NEXT_PUBLIC_POST_LOGIN_REDIRECT                       = "https://plsm-p-itn-fe-smcr-app-01-staging.azurewebsites.net"
    AUTH_FUNCTION_BASE_URL                                = "https://plsm-p-itn-auth-func-01-staging.azurewebsites.net"
    AUTH_JWT_SECRET                                       = data.azurerm_key_vault_secret.auth_jwt_secret.value
    AUTH_JWT_ISSUER                                       = "plsm-auth-service-staging"
    AUTH_JWT_AUDIENCE                                     = "plsm-fe-smcr-staging"
  }

  yaml_fe_smcr_sticky_app_setting_names = [
    "SIGNATURE_FN_URL",
    "SIGNATURE_FN_KEY",
    "AUTH_FUNCTION_BASE_URL",
    "AUTH_JWT_AUDIENCE",
    "AUTH_JWT_ISSUER",
    "NEXT_PUBLIC_APP_URL",
    "NEXT_PUBLIC_POST_LOGIN_REDIRECT",
  ]

  # ────────────────────────────────────────────────────────────
  # portale_fatturazione
  # ────────────────────────────────────────────────────────────

  yaml_pf_func_app_settings = {
    API_KEY_SECRET       = data.azurerm_key_vault_secret.apikey_endpoint_pf.value
    STORAGE_ACCOUNT_NAME = data.azurerm_key_vault_secret.storage_pf_name.value
    CONTAINER_NAME       = data.azurerm_key_vault_secret.container_pf_name.value
  }

  yaml_pf_func_slot_app_settings = local.yaml_pf_func_app_settings

  yaml_pf_func_sticky_app_setting_names = []

  # ────────────────────────────────────────────────────────────
  # crm_function
  # ────────────────────────────────────────────────────────────

  yaml_crm_func_app_settings = {
    DYNAMICS_BASE_URL                    = data.azurerm_key_vault_secret.dynamics_base_url.value
    DYNAMICS_URL_CONTACTS                = data.azurerm_key_vault_secret.dynamics_url_contacts.value
    DYNAMICS_BASE_URL_UAT                = data.azurerm_key_vault_secret.dynamics_base_url_uat.value
    DYNAMICS_URL_CONTACTS_UAT            = data.azurerm_key_vault_secret.dynamics_url_contacts_uat.value
    DIAGNOSTIC_LOGGING_ENABLED           = "false"
    DIAGNOSTIC_STORAGE_CONNECTION_STRING = data.azurerm_key_vault_secret.diagnostics_storage_connection_string.value
    DIAGNOSTIC_STORAGE_CONTAINER         = "crm-diagnostics"
    CRM_PRODUCTS_MAP_UAT                 = data.azurerm_key_vault_secret.crm_products_map_uat.value
    CRM_PRODUCTS_MAP_PROD                = data.azurerm_key_vault_secret.crm_products_map_prod.value
    CRM_TIPOLOGIA_REFERENTE_MAP_UAT      = data.azurerm_key_vault_secret.crm_tipologia_referente_map_uat.value
    CRM_TIPOLOGIA_REFERENTE_MAP_PROD     = data.azurerm_key_vault_secret.crm_tipologia_referente_map_prod.value
    MONITORING_DATABASE_URL              = data.azurerm_key_vault_secret.monitoring_database_url.value
    NODE_ENV                             = "production"
    WEBSITE_RUN_FROM_PACKAGE             = "1"
    DEBUG                                = "true"
  }

  yaml_crm_func_slot_app_settings = local.yaml_crm_func_app_settings

  yaml_crm_func_sticky_app_setting_names = []

  # ────────────────────────────────────────────────────────────
  # signature
  # ────────────────────────────────────────────────────────────

  yaml_signature_func_app_settings = {
    DSS_API_BASE_URL    = "http://dss-api-dem.northeurope.azurecontainer.io:8080"
    MAX_FILE_SIZE_BYTES = "10485760"
  }

  yaml_signature_func_slot_app_settings = local.yaml_signature_func_app_settings

  yaml_signature_func_sticky_app_setting_names = []

  # ────────────────────────────────────────────────────────────
  # aggregator_func
  # ────────────────────────────────────────────────────────────

  yaml_aggregator_func_app_settings = {
    SELC_AGGREGATION_INCREMENT_URL       = "https://api.selfcare.pagopa.it/external/internal/v1/onboarding/aggregation/increment"
    SELC_AGGREGATION_INCREMENT_API_KEY   = data.azurerm_key_vault_secret.fa_aggregator_api_key_aggregation_increment.value
    AGGREGATOR_INCREMENT_MODE            = "mock"
    DIAGNOSTIC_LOGGING_ENABLED           = "false"
    DIAGNOSTIC_STORAGE_CONNECTION_STRING = data.azurerm_key_vault_secret.diagnostics_storage_connection_string.value
    DIAGNOSTIC_STORAGE_CONTAINER         = "aggr-diagnostics"
    NODE_ENV                             = "production"
    WEBSITE_RUN_FROM_PACKAGE             = "1"
  }

  yaml_aggregator_func_slot_app_settings = local.yaml_aggregator_func_app_settings

  yaml_aggregator_func_sticky_app_setting_names = []

  # ────────────────────────────────────────────────────────────────
  # Metadati ambiente
  # ────────────────────────────────────────────────────────────────

  yaml_environment = {
    prefix          = "plsm"
    env_short       = "p"
    location        = "italynorth"
    instance_number = "01"
  }

  yaml_tags = {
    CostCenter     = "TS310 - PAGAMENTI & SERVIZI"
    CreatedBy      = "Terraform"
    Environment    = "Prod"
    Owner          = "PLSM"
    ManagementTeam = "Service Management"
    Source         = "https://github.com/pagopa/plsm-service-management/tree/main"
  }
}
