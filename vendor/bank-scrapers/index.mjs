import * as os2 from 'os';
import os2__default, { release, type } from 'os';
import moment from 'moment-timezone';
import { generateKeyPair, randomUUID, constants, randomBytes, createHmac, createPublicKey, createPrivateKey, createHash, generateKeyPairSync, scryptSync, createECDH, createCipheriv, sign, randomInt, createDecipheriv, publicEncrypt, createSign, X509Certificate } from 'crypto';
import pino from 'pino';
import * as path2 from 'path';
import { AsyncLocalStorage } from 'async_hooks';
import * as fs from 'fs';
import { readFileSync } from 'fs';
import { parse, html } from 'parse5';
import { parseExpression, parse as parse$1 } from '@babel/parser';
import { promisify } from 'util';
import { EventEmitter } from 'events';
import { request, Agent } from 'https';
import { checkServerIdentity, TLSSocket } from 'tls';

// src/Definitions.ts
var PASSWORD_FIELD = "password";
var CompanyTypes = /* @__PURE__ */ ((CompanyTypes2) => {
  CompanyTypes2["Hapoalim"] = "hapoalim";
  CompanyTypes2["Beinleumi"] = "beinleumi";
  CompanyTypes2["Amex"] = "amex";
  CompanyTypes2["Isracard"] = "isracard";
  CompanyTypes2["VisaCal"] = "visaCal";
  CompanyTypes2["Max"] = "max";
  CompanyTypes2["OtsarHahayal"] = "otsarHahayal";
  CompanyTypes2["Discount"] = "discount";
  CompanyTypes2["Mercantile"] = "mercantile";
  CompanyTypes2["Mizrahi"] = "mizrahi";
  CompanyTypes2["Leumi"] = "leumi";
  CompanyTypes2["Massad"] = "massad";
  CompanyTypes2["Yahav"] = "yahav";
  CompanyTypes2["OneZero"] = "oneZero";
  CompanyTypes2["Pagi"] = "pagi";
  CompanyTypes2["PayBox"] = "payBox";
  CompanyTypes2["Pepper"] = "pepper";
  return CompanyTypes2;
})(CompanyTypes || {});
var SCRAPERS = {
  ["hapoalim" /* Hapoalim */]: {
    name: "Bank Hapoalim",
    loginFields: ["userCode", PASSWORD_FIELD]
  },
  ["leumi" /* Leumi */]: {
    name: "Bank Leumi",
    loginFields: ["username", PASSWORD_FIELD]
  },
  ["mizrahi" /* Mizrahi */]: {
    name: "Mizrahi Bank",
    loginFields: ["username", PASSWORD_FIELD]
  },
  ["discount" /* Discount */]: {
    name: "Discount Bank",
    loginFields: ["id", PASSWORD_FIELD, "num"]
  },
  ["mercantile" /* Mercantile */]: {
    name: "Mercantile Bank",
    loginFields: ["id", PASSWORD_FIELD, "num"]
  },
  ["otsarHahayal" /* OtsarHahayal */]: {
    name: "Bank Otsar Hahayal",
    loginFields: ["username", PASSWORD_FIELD]
  },
  ["max" /* Max */]: {
    name: "Max",
    loginFields: ["username", PASSWORD_FIELD]
  },
  ["visaCal" /* VisaCal */]: {
    name: "Visa Cal",
    loginFields: ["username", PASSWORD_FIELD]
  },
  ["isracard" /* Isracard */]: {
    name: "Isracard",
    loginFields: ["id", "card6Digits", PASSWORD_FIELD]
  },
  ["amex" /* Amex */]: {
    name: "Amex",
    loginFields: ["id", "card6Digits", PASSWORD_FIELD]
  },
  ["beinleumi" /* Beinleumi */]: {
    name: "Beinleumi",
    loginFields: ["username", PASSWORD_FIELD]
  },
  ["massad" /* Massad */]: {
    name: "Massad",
    loginFields: ["username", PASSWORD_FIELD]
  },
  ["yahav" /* Yahav */]: {
    name: "Bank Yahav",
    loginFields: ["num", "nationalID", PASSWORD_FIELD]
  },
  ["oneZero" /* OneZero */]: {
    name: "One Zero",
    loginFields: ["email", PASSWORD_FIELD]
  },
  ["pagi" /* Pagi */]: {
    name: "Pagi",
    loginFields: ["username", PASSWORD_FIELD]
  },
  ["payBox" /* PayBox */]: {
    name: "PayBox (by Discount Bank)",
    loginFields: ["phoneNumber"]
  },
  ["pepper" /* Pepper */]: {
    name: "Pepper (by Bank Leumi)",
    loginFields: ["phoneNumber", PASSWORD_FIELD]
  }
};
var ScraperProgressTypes = /* @__PURE__ */ ((ScraperProgressTypes2) => {
  ScraperProgressTypes2["Initializing"] = "INITIALIZING";
  ScraperProgressTypes2["StartScraping"] = "START_SCRAPING";
  ScraperProgressTypes2["LoggingIn"] = "LOGGING_IN";
  ScraperProgressTypes2["LoginSuccess"] = "LOGIN_SUCCESS";
  ScraperProgressTypes2["LoginFailed"] = "LOGIN_FAILED";
  ScraperProgressTypes2["ChangePassword"] = "CHANGE_PASSWORD";
  ScraperProgressTypes2["EndScraping"] = "END_SCRAPING";
  ScraperProgressTypes2["Terminating"] = "TERMINATING";
  return ScraperProgressTypes2;
})(ScraperProgressTypes || {});

// src/Scrapers/Base/ErrorTypes.ts
var ScraperErrorTypes = /* @__PURE__ */ ((ScraperErrorTypes2) => {
  ScraperErrorTypes2["TwoFactorRetrieverMissing"] = "TWO_FACTOR_RETRIEVER_MISSING";
  ScraperErrorTypes2["InvalidOtp"] = "INVALID_OTP";
  ScraperErrorTypes2["InvalidPassword"] = "INVALID_PASSWORD";
  ScraperErrorTypes2["InvalidPhoneNumber"] = "INVALID_PHONE_NUMBER";
  ScraperErrorTypes2["ChangePassword"] = "CHANGE_PASSWORD";
  ScraperErrorTypes2["Timeout"] = "TIMEOUT";
  ScraperErrorTypes2["NetworkError"] = "NETWORK_ERROR";
  ScraperErrorTypes2["AccountBlocked"] = "ACCOUNT_BLOCKED";
  ScraperErrorTypes2["Generic"] = "GENERIC";
  ScraperErrorTypes2["WafBlocked"] = "WAF_BLOCKED";
  return ScraperErrorTypes2;
})(ScraperErrorTypes || {});
var ErrorTypes_default = ScraperErrorTypes;

// src/Scrapers/Base/ScraperError.ts
var ScraperError = class extends Error {
  /**
   * Create a scraper error with a sanitized message.
   * @param message - Human-readable error description (must not contain PII).
   * @param options - Optional error options (e.g., cause).
   */
  constructor(message, options) {
    super(message, options);
    this.name = "ScraperError";
  }
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigRingConstants.ts
var ISRACARD_RING = {
  base: "https://ring.isracard.co.il",
  applicationId: "mi",
  isrdomain: "isracard",
  companyCode: "11",
  sessionWalletId: "216",
  cookieDomain: "isracard.co.il"
};
var AMEX_RING = {
  base: "https://ring.americanexpress.co.il",
  applicationId: "ma",
  isrdomain: "amex",
  companyCode: "77",
  sessionWalletId: "AQ",
  cookieDomain: "americanexpress.co.il"
};
var RING_WALLET_ID = "216";
var RING_USER_AGENT = "Mozilla/5.0 (Linux; Android 11; Pixel 3 Build/RQ1A.210105.003; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/83.0.4103.120 Mobile Safari/537.36";
function ringFrameHeaders(ring) {
  const host = new URL(ring.base).host;
  return { Host: host, "Accept-Encoding": "identity", Connection: "keep-alive" };
}
var RING_APP_HEADERS_BEFORE_DOMAIN = {
  Accept: "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json"
};
var RING_APP_HEADERS_AFTER_DOMAIN = {
  "Accept-Language": "en",
  platform: "mobile",
  "User-Agent": RING_USER_AGENT,
  "X-CLIENT-IP": "0.0.0.0"
};
function ringAppHeaders(ring) {
  const domain = { isrdomain: ring.isrdomain };
  return { ...RING_APP_HEADERS_BEFORE_DOMAIN, ...domain, ...RING_APP_HEADERS_AFTER_DOMAIN };
}
function ringStaticHeaders(ring) {
  return { ...ringFrameHeaders(ring), ...ringAppHeaders(ring) };
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigRingBodies.ts
var ONE = { $literal: "1" };
var ZERO = { $literal: "0" };
var COUNTRY = { $literal: "212" };
var RETURN_MESSAGE = { $literal: "true" };
var AP = { $literal: "MisparZihuy" };
var ID = { $ref: "creds.id" };
var CARD6 = { $ref: "creds.card6Digits" };
var USER_NAME = { $ref: "carry.userName" };
var UDID = { $ref: "carry.udid" };
var KEY = { $ref: "carry.key" };
var DEVICE = { MAC: ONE, UDID, ARRAY: ZERO };
var VALIDATE_FIELDS = {
  id: ID,
  idType: ONE,
  cardSuffix: CARD6,
  countryCode: COUNTRY,
  checkLevel: ONE,
  returnMessage: RETURN_MESSAGE,
  reqName: { $literal: "ValidateIdDataNoReg" },
  loginTypeId: ONE
};
var LOGIN_BODY = {
  shape: {
    MisparZihuy: ID,
    KodMishtamesh: USER_NAME,
    Sisma: { $ref: "creds.password" },
    KodZihuy: ONE,
    KodEretz: COUNTRY,
    returnMessage: RETURN_MESSAGE,
    ap: AP,
    reqName: { $literal: "performNewLogon" },
    bcKey: { $ref: "carry.bcKey" }
  }
};
var KEY_CHECK_FIELDS = {
  reqName: { $literal: "CustomerValidateKeyOtp" },
  applicationSource: ONE,
  returnMessage: RETURN_MESSAGE,
  ...DEVICE
};
var DEVICE_KEY_FIELDS = {
  ...KEY_CHECK_FIELDS,
  checkLevel: { $literal: "9" },
  idType: ONE,
  countryCode: COUNTRY,
  idNumber: ID,
  cardSuffix: CARD6
};
var REGISTER_FIELDS = {
  reqName: { $literal: "CustomerDataRegistration" },
  idNumber: ID,
  idType: ONE,
  countryCode: COUNTRY,
  activityType: ONE,
  applicationSource: ONE,
  defaultIdMethod: ONE,
  entryMethod: ONE,
  key: KEY,
  ...DEVICE,
  returnMessage: RETURN_MESSAGE
};
var RESUME_FIELDS = {
  ...KEY_CHECK_FIELDS,
  checkLevel: { $literal: "4" },
  idMethod: ONE,
  key: KEY
};
var SESSION_TOKEN_FIELDS = {
  reqName: { $literal: "performLogonOtp" },
  MisparZihuy: ID,
  KodZihuy: ONE,
  KodEretz: COUNTRY,
  countryCode: COUNTRY,
  KodMedina: COUNTRY,
  KodMishtamesh: USER_NAME,
  otpSMS: { $literal: false },
  returnMessage: RETURN_MESSAGE,
  ap: AP,
  paymentAppInstanceId: { $literal: "" }
};
function sessionTokenBody(sessionWalletId) {
  return { shape: { ...SESSION_TOKEN_FIELDS, walletId: { $literal: sessionWalletId } } };
}
function withCompany(fields, companyCode) {
  return { shape: { ...fields, companyCode } };
}
function buildRingBodies(companyCode, sessionWalletId) {
  const company = { $literal: companyCode };
  const shared = { login: LOGIN_BODY, sessionToken: sessionTokenBody(sessionWalletId) };
  const validate2 = withCompany(VALIDATE_FIELDS, company);
  const deviceKey = withCompany(DEVICE_KEY_FIELDS, company);
  const register = withCompany(REGISTER_FIELDS, company);
  const resume = withCompany(RESUME_FIELDS, company);
  return { ...shared, validate: validate2, deviceKey, register, resume };
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigRingSteps.ts
var RING_STEP_HEADERS = {
  BCKey: { $ref: "carry.bcKey" },
  TraceIdentifier: { $ref: "uuid" }
};
var KEY_CHECK_OUTCOME = {
  codePointer: "/CustomerValidateKeyOtpBean/returnCode",
  successCodes: ["1"],
  failureMap: {},
  defaultFailure: "GENERIC" /* Generic */
};
var VALIDATE = {
  name: "validate",
  serviceName: "ValidateIdDataNoReg",
  outcome: {
    codePointer: "/ValidateIdDataNoRegBean/returnCode",
    successCodes: ["1"],
    failureMap: { "4": "CHANGE_PASSWORD" /* ChangePassword */ },
    defaultFailure: "INVALID_PASSWORD" /* InvalidPassword */
  },
  optionalExtractsToCarry: {
    bcKey: { pointer: "/ValidateIdDataNoRegBean/bcKey" },
    userName: { pointer: "/ValidateIdDataNoRegBean/userName" }
  }
};
var LOGIN = {
  name: "login",
  serviceName: "performNewLogon",
  outcome: {
    codePointer: "/Header/Status",
    successCodes: ["1"],
    failureMap: { "3": "CHANGE_PASSWORD" /* ChangePassword */ },
    defaultFailure: "INVALID_PASSWORD" /* InvalidPassword */
  }
};
var DEVICE_KEY = {
  name: "deviceKey",
  serviceName: "CustomerValidateKeyOtp",
  outcome: KEY_CHECK_OUTCOME,
  extractsToCarry: { key: "/CustomerValidateKeyOtpBean/key" }
};
var REGISTER = {
  name: "register",
  serviceName: "CustomerDataRegistration",
  outcome: { ...KEY_CHECK_OUTCOME, codePointer: "/CustomerDataRegistrationBean/returnCode" }
};
var RESUME = {
  name: "resume",
  serviceName: "CustomerValidateKeyOtp",
  outcome: KEY_CHECK_OUTCOME,
  optionalExtractsToCarry: {
    key: { pointer: "/CustomerValidateKeyOtpBean/key" },
    bcKey: { pointer: "/CustomerValidateKeyOtpBean/bcKey" },
    userName: { pointer: "/CustomerValidateKeyOtpBean/userName" }
  }
};
var SESSION_TOKEN = {
  name: "sessionToken",
  serviceName: "performLogonOtp",
  outcome: { ...KEY_CHECK_OUTCOME, codePointer: "/CustomerLogonBean/returnCode" }
};
var RING_STEP_SPECS = [
  VALIDATE,
  LOGIN,
  DEVICE_KEY,
  REGISTER,
  RESUME,
  SESSION_TOKEN
];
var RING_WARM_STEP_INDEX = RING_STEP_SPECS.indexOf(RESUME);
function ringStep(spec, body, applicationId) {
  const { serviceName, extractsToCarry = {}, ...rest } = spec;
  const app = { $literal: applicationId };
  const queryTemplate = { serviceName: { $literal: serviceName }, applicationId: app };
  const wire = { urlTag: "auth.service", queryTemplate, headers: RING_STEP_HEADERS };
  return { ...rest, ...wire, extractsToCarry, body };
}
function buildRingSteps(ring) {
  const bodies = buildRingBodies(ring.companyCode, ring.sessionWalletId);
  return RING_STEP_SPECS.map(
    (spec) => ringStep(spec, bodies[spec.name], ring.applicationId)
  );
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigRing.ts
var RING_SEEDS = [
  { field: "udid", bootstrap: { kind: "sha256-prefix-16", from: "id" } },
  { field: "bcKey", bootstrap: { kind: "random-uuid" }, ifAbsent: true }
];
var RING_TRANSPORT_PROFILE = {
  tlsProfile: "openssl-http1",
  sessionCookies: true
};
var RING_MAX_TOKEN_CHARS = 16384;
var RING_WARM = {
  kind: "carry-bundle",
  credsField: "otpLongTermToken",
  fromStepIndex: RING_WARM_STEP_INDEX,
  validation: "bank-call",
  accountFields: ["id", "card6Digits"],
  slots: ["key", "bcKey"],
  maxTokenChars: RING_MAX_TOKEN_CHARS,
  cookies: true,
  coldFallback: "any"
};
var RING_SHARED = {
  flow: "sms-otp",
  envelope: {},
  authScheme: "none",
  requiredCreds: { id: "digits", card6Digits: "sixDigits", password: "nonEmpty" },
  seedCarryFromCreds: RING_SEEDS,
  derivedCarry: [{ into: "userName", parts: [] }],
  warmStart: RING_WARM
};
function buildRingApiDirectCall(ring) {
  const staticHeaders = ringStaticHeaders(ring);
  const steps = buildRingSteps(ring);
  const warmStart = { ...RING_SHARED.warmStart, provider: ring.isrdomain };
  return { ...RING_SHARED, staticHeaders, steps, warmStart };
}
function buildRingTransport(ring) {
  const identityBase = `${ring.base}/`;
  const paths = { "auth.service": `${ring.base}/service` };
  const graphql = identityBase;
  const cookieDomains = [ring.cookieDomain];
  return { identityBase, graphql, paths, ...RING_TRANSPORT_PROFILE, cookieDomains };
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigAmex.ts
var AMEX_API_DIRECT_CALL = buildRingApiDirectCall(AMEX_RING);
var AMEX_TRANSPORT = buildRingTransport(AMEX_RING);

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigHttpStatus.ts
var NON_200_SUCCESS = Array.from({ length: 99 }, (_unused, index) => 201 + index);
var REFUSED = NON_200_SUCCESS.map((code) => [
  code,
  "fail"
]);
var ONLY_200_STATUS_POLICY = Object.fromEntries(REFUSED);
var PipelineBankConfigHttpStatus_default = ONLY_200_STATUS_POLICY;

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigFibiFamilyConstants.ts
var FIBI_UA = "BankApiInteroperabilityResearch/1.0";
var FIBI_TS_CLIENT_VERSION = "7.3.0;[11]";
var FIBI_TS_AUTHORIZATION = "TSToken null; tid=null";
var FIBI_PATHS = {
  servlet: "/MatafLoginService/MatafLoginServlet",
  keyExchange: "//api/v2/auth/key_exchange",
  login: "//api/v2/auth/login",
  assert: "//api/v2/auth/assert",
  bootstrap: "/MatafRestApiService/rest/authSSO/authSSO",
  authorize: "/appsng/bff-portal-shell/api/v1/autorization/authorize"
};
var FIBI_PAGE_MAX_CHARS = 2097152;
var FIBI_SSO_MAX_CHARS = 131072;
var FIBI_HTML = "text/html";
var FIBI_PAGE_ACCEPT = "text/html,application/xhtml+xml";
var FIBI_STATUS_POLICY = PipelineBankConfigHttpStatus_default;
function fibiEntryUrl(brand) {
  const query = `bankId=${brand.portalId}&site=Private&KODSAFA=HE`;
  return `${brand.origin}${FIBI_PATHS.servlet}?${query}`;
}
function fibiServletUrl(brand) {
  return `${brand.origin}${FIBI_PATHS.servlet}`;
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigLiteralHeaders.ts
function literalHeaders(headers) {
  const entries = Object.entries(headers).map(([name, value]) => [name, { $literal: value }]);
  return Object.fromEntries(entries);
}
var PipelineBankConfigLiteralHeaders_default = literalHeaders;

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigFibiFamilyPortal.ts
var SSO_MAX_CHARS = 32768;
var PAGE = { response: "text", maxTextChars: FIBI_PAGE_MAX_CHARS, mediaType: FIBI_HTML };
function staticFormFields(brand) {
  return {
    isPaymentProc: "false",
    KODSAFA: "HE",
    userLoginHome: "Private",
    bankId: brand.portalId,
    showCaptcha: "false",
    lang: "HE"
  };
}
function literalField(value) {
  return { $literal: value };
}
function formEntryOf(field) {
  const [name, value] = field;
  return [name, literalField(value)];
}
var FILLED = {
  passwordEnc: { $ref: "carry.token" },
  user: { $ref: "creds.username" }
};
function logonBodyOf(brand) {
  const fields = staticFormFields(brand);
  const entries = Object.entries(fields);
  const literalEntries = entries.map(formEntryOf);
  const shape = { ...Object.fromEntries(literalEntries), ...FILLED };
  return { shape };
}
function logonHeadersOf(brand) {
  const referer = fibiEntryUrl(brand);
  return PipelineBankConfigLiteralHeaders_default({
    accept: FIBI_PAGE_ACCEPT,
    "user-agent": FIBI_UA,
    origin: brand.origin,
    referer
  });
}
function fibiLogonStep(brand) {
  const body = logonBodyOf(brand);
  const headers = logonHeadersOf(brand);
  const step = { name: "logon", urlTag: "auth.logon", extractsToCarry: {} };
  return { ...step, method: "POST", body, encoding: "form-utf8", headers, ...PAGE };
}
var BOOTSTRAP = {
  name: "bootstrap",
  urlTag: "auth.bootstrap",
  extractsToCarry: {},
  body: { shape: { TPPName: { $literal: "shell" } } },
  response: "text",
  maxTextChars: FIBI_SSO_MAX_CHARS,
  textCaptures: { ssoCode: { pattern: String.raw`^[\s\S]*?code=([\s\S]+)$`, group: 1 } },
  extractRules: {
    ssoCode: {
      pattern: String.raw`^[\x21\x24-\x26\x28-\x3b\x3d\x3f-\x5b\x5d-\x7e]+$`,
      maxChars: SSO_MAX_CHARS
    }
  }
};
var SESSION_TOKEN2 = {
  name: "sessionToken",
  urlTag: "identity.sessionToken",
  method: "GET",
  extractsToCarry: {},
  rawQuery: { prefix: "code=", parts: ["carry.ssoCode"] },
  headerExtractsToCarry: { authorization: { header: "authorization" } },
  extractRules: {
    authorization: {
      pattern: String.raw`^[^\x00-\x20\x7f][^\x00-\x1f\x7f]*$`,
      maxChars: SSO_MAX_CHARS
    }
  },
  response: "document",
  strictUtf8: false
};
function fibiSsoSteps(brand) {
  const sender = { accept: "application/json", "user-agent": FIBI_UA, origin: brand.origin };
  const headers = {
    ...PipelineBankConfigLiteralHeaders_default(sender),
    referer: { $literal: fibiEntryUrl(brand) }
  };
  const transactionId = { "x-fibi-transaction-id": { $ref: "uuid" } };
  const sessionToken = { ...SESSION_TOKEN2, headers: { ...headers, ...transactionId } };
  return [{ ...BOOTSTRAP, headers }, sessionToken];
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigFibiFamilyBodies.ts
var FLOW_HEADER = {
  type: { $literal: "flow_id" },
  flow_id: { $ref: "carry.flowId" }
};
var UID_HEADER = { type: { $literal: "uid" }, uid: { $ref: "carry.uid" } };
var ACTION = { $literal: "authentication" };
var AUTHENTICATE = { $literal: "authenticate" };
var OTP = { $literal: "otp" };
var FCH = { $ref: "carry.challenge" };
var OTP_ID = { $ref: "carry.otpAssertionId" };
var FIBI_KEY_EXCHANGE_BODY = {
  shape: {
    headers: [
      FLOW_HEADER,
      {
        type: { $literal: "key_exchange" },
        scheme: { $literal: 2 },
        y: { $ref: "carry.ecdhPublic" }
      }
    ],
    data: { r: { $literal: "Hello Encrypted World" } }
  }
};
function loginData(bankNum) {
  return {
    policy_request_id: { $literal: "Login" },
    params: { bankId: { $literal: bankNum } },
    collection_result: { $ref: "fingerprint" }
  };
}
var PASSWORD_DATA = {
  action: ACTION,
  assert: AUTHENTICATE,
  assertion_id: { $ref: "carry.pwdAssertionId" },
  fch: FCH,
  data: { password: { $ref: "creds.password" } },
  method: { $literal: "password" }
};
var OTP_TRIGGER_DATA = {
  action: ACTION,
  assert: OTP,
  assertion_id: OTP_ID,
  fch: FCH,
  data: { target_id: { $ref: "carry.otpTargetId" }, channel_index: { $literal: 0 } },
  method: OTP
};
var OTP_DATA = {
  action: ACTION,
  assert: AUTHENTICATE,
  assertion_id: OTP_ID,
  fch: FCH,
  data: { otp: { $ref: "carry.otpCode" } },
  method: OTP
};
function sealed(data) {
  return { shape: { headers: [FLOW_HEADER, UID_HEADER], data } };
}
var FIBI_PASSWORD_BODY = sealed(PASSWORD_DATA);
var FIBI_OTP_TRIGGER_BODY = sealed(OTP_TRIGGER_DATA);
var FIBI_OTP_BODY = sealed(OTP_DATA);
function fibiLoginBody(bankNum) {
  const data = loginData(bankNum);
  return sealed(data);
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigFibiFamilyClassify.ts
var METHOD = "/data/control_flow/0/methods/0";
var METHOD_TYPE = `${METHOD}/type`;
var METHOD_ID = `${METHOD}/assertion_id`;
var CHALLENGE = "/data/challenge";
var STATE = "/data/state";
var SMS = `${METHOD}/channels/?type=sms`;
var SMS_ID = `${SMS}/assertion_id`;
var SMS_TARGETS = `${SMS}/targets`;
var FORMAT = [`${METHOD}/format`, `${METHOD}/otp_format`];
var TRIGGER_FORMAT = "/data/data/otp_format";
var OTP_LENGTHS = [4, 5, 6, 7, 8, 9, 10];
var LENGTH_RANGE = { min: 4, max: 10 };
var PENDING = { pointer: STATE, equals: "pending" };
var NOT_LOCKED = { pointer: `${METHOD}/locked`, equals: false };
var NOT_EXPIRED = { pointer: `${METHOD}/expired`, equals: false };
var ONE_METHOD = [
  PENDING,
  { pointer: "/data/control_flow", items: 1 },
  { pointer: "/data/control_flow/0/type", equals: "authentication" },
  { pointer: "/data/control_flow/0/methods", items: 1 }
];
var PASSWORD = [
  ...ONE_METHOD,
  { pointer: METHOD_TYPE, equals: "password" }
];
var OTP_OFFER = [
  ...ONE_METHOD,
  { pointer: METHOD_TYPE, equals: "otp" },
  NOT_LOCKED,
  NOT_EXPIRED,
  { pointer: `${METHOD}/channels`, items: 1 },
  { pointer: SMS_ID, text: { maxChars: 2048 } },
  { pointer: SMS_TARGETS, keys: 1 }
];
var OTP_TARGET = {
  otpAssertionId: { pointer: SMS_ID, maxChars: 2048 },
  otpTargetId: { pointer: SMS_TARGETS, onlyKey: true, maxChars: 256 }
};
var DONE = {
  name: "done",
  when: [
    { pointer: STATE, equals: "completed" },
    { pointer: "/data/assertions_complete", equals: true },
    { pointer: "/data/token", text: { maxChars: 32768, pattern: String.raw`^[^\x00-\x20]+$` } }
  ]
};
var ROOT_GUARD = {
  format: [],
  otp_format: [{ pointer: `${METHOD}/format`, absent: true }]
};
function unformattedOtp(state) {
  const when = [
    ...OTP_OFFER,
    { pointer: `${METHOD}/state`, equals: state },
    { pointer: FORMAT, absent: true }
  ];
  return { name: `otp-${state}`, when, captures: OTP_TARGET };
}
function numericFormatChecks(prefix) {
  return [
    { pointer: `${prefix}/type`, equals: "numeric" },
    { pointer: `${prefix}/length`, oneOf: OTP_LENGTHS }
  ];
}
function otpLengthCapture(prefix) {
  return { pointer: `${prefix}/length`, maxChars: 2, integer: LENGTH_RANGE };
}
function numericOtp(state, root) {
  const prefix = `${METHOD}/${root}`;
  const stateCheck = { pointer: `${METHOD}/state`, equals: state };
  const when = [...OTP_OFFER, stateCheck, ...ROOT_GUARD[root], ...numericFormatChecks(prefix)];
  const otpLength = otpLengthCapture(prefix);
  return { name: `otp-${state}`, when, captures: { ...OTP_TARGET, otpLength } };
}
var FIBI_LOGIN_CLASSIFIER = {
  into: "loginBranch",
  cases: [
    {
      name: "password",
      when: [
        ...PASSWORD,
        NOT_LOCKED,
        NOT_EXPIRED,
        { pointer: CHALLENGE, text: { maxChars: 16384 } },
        { pointer: METHOD_ID, text: { maxChars: 2048 } }
      ],
      captures: {
        pwdAssertionId: { pointer: METHOD_ID, maxChars: 2048 },
        challenge: { pointer: CHALLENGE, maxChars: 16384 }
      }
    },
    {
      name: "locked",
      when: [...PASSWORD, { pointer: `${METHOD}/locked`, equals: true }],
      fail: "ACCOUNT_BLOCKED" /* AccountBlocked */
    },
    {
      name: "expired",
      when: [...PASSWORD, NOT_LOCKED, { pointer: `${METHOD}/expired`, equals: true }],
      fail: "CHANGE_PASSWORD" /* ChangePassword */
    }
  ]
};
var FIBI_AUTH_CLASSIFIER = {
  into: "authBranch",
  cases: [
    DONE,
    numericOtp("generate", "format"),
    numericOtp("generate", "otp_format"),
    unformattedOtp("generate"),
    numericOtp("validate", "format"),
    numericOtp("validate", "otp_format"),
    unformattedOtp("validate")
  ]
};
var FIBI_OTP_TRIGGER_CLASSIFIER = {
  into: "otpTrigger",
  cases: [
    { name: "pending", when: [PENDING, { pointer: TRIGGER_FORMAT, absent: true }] },
    {
      name: "pending",
      when: [PENDING, ...numericFormatChecks(TRIGGER_FORMAT)],
      captures: { otpLength: otpLengthCapture(TRIGGER_FORMAT) }
    }
  ]
};
var FIBI_OTP_RESULT_CLASSIFIER = { into: "otpResult", cases: [DONE] };

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigFibiFamilyTransmit.ts
var JSON_TYPE = "application/json";
var TOKEN = "/data/token";
var DID = { pointer: "/headers/?type=device_id/device_id", keepExisting: true };
var SID_POINTER = "/headers/?type=session_id/session_id";
var SESSION_EXTRACTS = { did: DID, sid: { pointer: SID_POINTER } };
var SESSION_RULES = {
  did: { pattern: String.raw`^[\w.:-]+$`, maxChars: 256 },
  sid: { pattern: String.raw`^[\x21-\x7e]+$`, maxChars: 2048 }
};
var SEALED = {
  kind: "ecdh-aes-cbc",
  mode: "sealed",
  keyRef: "carry.envelopeKey",
  sessionRef: "carry.envelopeSession"
};
var ENCRYPTION_KEY = {
  name: "encryptionKey",
  urlTag: "auth.encryptionKey",
  extractsToCarry: {},
  optionalExtractsToCarry: SESSION_EXTRACTS,
  body: FIBI_KEY_EXCHANGE_BODY,
  /** The client point the login and the seal read; no page supplies it now. */
  generate: [
    { kind: "ecdh-key", curve: "secp256k1", publicInto: "ecdhPublic", privateInto: "ecdhPrivate" }
  ],
  codec: {
    kind: "ecdh-aes-cbc",
    mode: "exchange",
    privateRef: "carry.ecdhPrivate",
    keyInto: "envelopeKey",
    sessionInto: "envelopeSession"
  }
};
var LOGIN2 = {
  name: "login",
  urlTag: "auth.login",
  extractsToCarry: { sid: SID_POINTER },
  optionalExtractsToCarry: { did: DID },
  codec: SEALED,
  classify: FIBI_LOGIN_CLASSIFIER
};
var ASSERTION = {
  urlTag: "auth.assert",
  codec: SEALED,
  failIfPresent: ["/data/assertion_error_code"],
  optionalExtractsToCarry: SESSION_EXTRACTS
};
var ASSERT_PASSWORD = {
  ...ASSERTION,
  name: "assertPassword",
  extractsToCarry: {},
  optionalExtractsToCarry: { ...SESSION_EXTRACTS, token: { pointer: TOKEN } },
  body: FIBI_PASSWORD_BODY,
  bankErrorType: "INVALID_PASSWORD" /* InvalidPassword */,
  classify: FIBI_AUTH_CLASSIFIER
};
var OTP_INIT = {
  ...ASSERTION,
  name: "otpInit",
  extractsToCarry: {},
  body: FIBI_OTP_TRIGGER_BODY,
  bankErrorType: "GENERIC" /* Generic */,
  classify: FIBI_OTP_TRIGGER_CLASSIFIER,
  runIf: { carry: "authBranch", oneOf: ["otp-generate"] }
};
var ASSERT_OTP = {
  ...ASSERTION,
  name: "assertOtp",
  extractsToCarry: { token: TOKEN },
  body: FIBI_OTP_BODY,
  bankErrorType: "INVALID_OTP" /* InvalidOtp */,
  classify: FIBI_OTP_RESULT_CLASSIFIER,
  runIf: { carry: "authBranch", oneOf: ["otp-generate", "otp-validate"] },
  preHook: {
    awaitCredsField: "otpCodeRetriever",
    intoCarryField: "otpCode",
    valuePattern: "^[0-9]{4,10}$",
    valueLengthRef: "carry.otpLength"
  }
};
function transmitHeaders(brand) {
  const referer = fibiEntryUrl(brand);
  const sdk = {
    "x-ts-client-version": FIBI_TS_CLIENT_VERSION,
    authorization: FIBI_TS_AUTHORIZATION
  };
  const caller = { "user-agent": FIBI_UA, origin: brand.origin, referer };
  return PipelineBankConfigLiteralHeaders_default({ "content-type": JSON_TYPE, accept: JSON_TYPE, ...sdk, ...caller });
}
function fibiOpeningSteps(brand) {
  const did = { $ref: "carry.did", optional: true };
  const queryTemplate = { aid: { $literal: brand.aid }, did };
  const part = { headers: transmitHeaders(brand), queryTemplate, extractRules: SESSION_RULES };
  const login = { ...LOGIN2, body: fibiLoginBody(brand.bankNum) };
  return [ENCRYPTION_KEY, login].map((step) => ({ ...step, ...part }));
}
function fibiAssertSteps(brand) {
  const ids = { did: { $ref: "carry.did" }, sid: { $ref: "carry.sid" } };
  const queryTemplate = { aid: { $literal: brand.aid }, ...ids };
  const part = { headers: transmitHeaders(brand), queryTemplate, extractRules: SESSION_RULES };
  return [ASSERT_PASSWORD, OTP_INIT, ASSERT_OTP].map((step) => ({ ...step, ...part }));
}
var DEVICE_DETAILS = {
  os_type: type(),
  os_version: release(),
  device_model: `Node.js ${process.versions.node}`,
  device_platform: process.platform,
  timezone_offset: (/* @__PURE__ */ new Date()).getTimezoneOffset()
};
function deviceFingerprint(origin) {
  const { host } = new URL(origin);
  const metadata = { timestamp: { $ref: "nowMs" }, physical_app_id: { $literal: host } };
  const content = {
    device_details: { $literal: DEVICE_DETAILS },
    location: { $literal: { enabled: false } }
  };
  return { shape: { metadata, content } };
}
var PipelineBankConfigRuntimeFingerprint_default = deviceFingerprint;

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigFibiFamily.ts
var FIBI_LOGIN = {
  flow: "sms-otp",
  envelope: {},
  authScheme: "none",
  omitBankText: true,
  requiredCreds: { username: "nonEmpty", password: "nonEmpty" },
  sessionCarry: ["authorization"],
  seedCarryFromCreds: [
    { field: "flowId", bootstrap: { kind: "random-hex", bytes: 32, isUpperCase: true } }
  ],
  derivedCarry: [{ into: "uid", parts: ["creds.username"], transform: "lower" }]
};
var FIBI_WIRE = {
  nativeFetch: true,
  sessionCookies: true,
  redirectPolicy: "reject",
  statusPolicy: FIBI_STATUS_POLICY,
  mediaTypes: { json: "application/json" },
  strictUtf8: true
};
function fibiDeviceMemory(brand) {
  return {
    kind: "device-memory",
    provider: brand.provider,
    deviceIdField: "did",
    accountField: "username"
  };
}
function fibiLoginSteps(brand) {
  return [
    ...fibiOpeningSteps(brand),
    ...fibiAssertSteps(brand),
    fibiLogonStep(brand),
    ...fibiSsoSteps(brand)
  ];
}
function buildFibiApiDirectCall(brand) {
  const persistentAuth = fibiDeviceMemory(brand);
  const steps = fibiLoginSteps(brand);
  const fingerprint = PipelineBankConfigRuntimeFingerprint_default(brand.origin);
  return { ...FIBI_LOGIN, persistentAuth, fingerprint, steps };
}
function fibiOriginPaths(origin) {
  return {
    "auth.encryptionKey": `${origin}${FIBI_PATHS.keyExchange}`,
    "auth.login": `${origin}${FIBI_PATHS.login}`,
    "auth.assert": `${origin}${FIBI_PATHS.assert}`,
    "auth.bootstrap": `${origin}${FIBI_PATHS.bootstrap}`,
    "identity.sessionToken": `${origin}${FIBI_PATHS.authorize}`
  };
}
function fibiPaths(brand) {
  const portal = { "auth.logon": fibiServletUrl(brand) };
  const api = fibiOriginPaths(brand.origin);
  return { ...portal, ...api };
}
function buildFibiTransport(brand) {
  const base = `${brand.origin}/`;
  const paths = fibiPaths(brand);
  return { identityBase: base, graphql: base, paths, ...FIBI_WIRE };
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigBeinleumi.ts
var BEINLEUMI_BRAND = {
  origin: "https://online.fibi.co.il",
  portalId: "FIBIPORTAL",
  aid: "rest_app_031",
  bankNum: "031",
  provider: "beinleumi-web"
};
var BEINLEUMI_API_DIRECT_CALL = buildFibiApiDirectCall(BEINLEUMI_BRAND);
var BEINLEUMI_TRANSPORT = buildFibiTransport(BEINLEUMI_BRAND);

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigTelebankFamilyConstants.ts
var TELEBANK_ORIGIN = "https://start.telebank.co.il";
var LOGON_ERROR_CODE_POINTERS = ["/Error/ReturnedCode", "/Error/GeneratedCode"];
var LOGON_ERROR_TYPES = {
  E100129: "CHANGE_PASSWORD" /* ChangePassword */,
  "100129": "CHANGE_PASSWORD" /* ChangePassword */
};
var TELEBANK_UA = "BankApiInteroperabilityResearch/1.0";
var TELEBANK_RETAIL_PAGE = `${TELEBANK_ORIGIN}/apollo/retail3/`;
var JSON_TYPE2 = "application/json";
var TELEBANK_STATIC_HEADERS = Object.freeze({
  "user-agent": TELEBANK_UA,
  origin: TELEBANK_ORIGIN,
  language: "@cookie:language?HEBREW",
  site: "@cookie:site?retail",
  uuid: "@cookie:tuuid?",
  "x-xsrf-token": "@cookie-strict:XSRF-TOKEN",
  businessprocessid: ""
});
var TELEBANK_TITAN_HEADERS = Object.freeze({
  accept: JSON_TYPE2,
  referer: TELEBANK_RETAIL_PAGE
});
function telebankLoginPage(brand) {
  return `${TELEBANK_ORIGIN}${brand.loginPath}`;
}
function telebankLoginHeaders(brand) {
  const referer = telebankLoginPage(brand);
  return { accept: JSON_TYPE2, referer, accountnumber: "" };
}
function telebankLoginPostHeaders(brand) {
  return { ...telebankLoginHeaders(brand), "content-type": JSON_TYPE2 };
}
function telebankDocumentHeaders(brand) {
  const referer = telebankLoginPage(brand);
  return { accept: "text/html", referer };
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigTelebankFamilySteps.ts
var PAGE_CAP_CHARS = 131072;
var KEY_CAP_CHARS = 16384;
var BANK_ERROR_POINTERS = ["/Error", "/error", "/actionRequired"];
var STATUS = "/Login/Status";
function appContext(brand) {
  return {
    Application: { $literal: "WEB" },
    Caller: { $literal: "Internet" },
    Bank: { $literal: brand.bankCode },
    Lang: { $literal: "he" },
    CustType: { $literal: "private" }
  };
}
var STATUS_CASES = [
  { name: "statusAbsent", when: [{ pointer: STATUS, absent: true }] },
  { name: "statusSuccess", when: [{ pointer: STATUS, equals: "SUCCESS" }] },
  {
    name: "statusRejected",
    when: [
      { pointer: STATUS, absent: true, negate: true },
      { pointer: STATUS, equals: "SUCCESS", negate: true }
    ],
    fail: "INVALID_PASSWORD" /* InvalidPassword */
  }
];
function loginHeaders(brand) {
  const headers = telebankLoginHeaders(brand);
  return PipelineBankConfigLiteralHeaders_default(headers);
}
function loginPostHeaders(brand) {
  const headers = telebankLoginPostHeaders(brand);
  return PipelineBankConfigLiteralHeaders_default(headers);
}
function documentHeaders(brand) {
  const headers = telebankDocumentHeaders(brand);
  return PipelineBankConfigLiteralHeaders_default(headers);
}
var PRIME_STEP = {
  name: "prime",
  urlTag: "auth.prime",
  method: "GET",
  response: "text",
  maxTextChars: PAGE_CAP_CHARS,
  setCookies: {
    cssName: "config.secrets.cssName",
    language: "config.secrets.language",
    t: "config.secrets.t",
    caller: "config.secrets.caller"
  },
  textCaptures: {
    appRoot: { pattern: String.raw`<app-root\b`, group: 0 },
    csrf: { pattern: "csrfToken", group: 0, absent: true }
  },
  extractsToCarry: {}
};
var ENCRYPTION_KEY_STEP = {
  name: "encryptionKey",
  urlTag: "auth.encryptionKey",
  failIfPresent: BANK_ERROR_POINTERS,
  extractsToCarry: { rsaKey: "/GetVerificationInfo/Key" },
  extractRules: { rsaKey: { type: "string", maxChars: KEY_CAP_CHARS } }
};
var LOGON_STEP = {
  name: "logon",
  urlTag: "auth.logon",
  seal: {
    kind: "rsa-pkcs1-v15",
    keyRef: "carry.rsaKey",
    fields: [
      { sourceRef: "creds.num", writeTo: "/ThirdIdentifier" },
      { sourceRef: "creds.password", writeTo: "/Password" }
    ]
  },
  redirect: {
    maxHops: 1,
    postAsGet: true,
    allow: [
      {
        origin: TELEBANK_ORIGIN,
        paths: ["/Lobby/gatewayAPI/loginSuccessResponse"],
        exactQuery: true
      }
    ]
  },
  failIfPresent: BANK_ERROR_POINTERS,
  bankErrorCodePointers: LOGON_ERROR_CODE_POINTERS,
  bankErrorTypeByCode: LOGON_ERROR_TYPES,
  classify: { into: "loginStatus", cases: STATUS_CASES },
  extractsToCarry: { mi6: "/Login/MI6" },
  extractRules: { mi6: { type: "string", equalsRef: "carry.uidMd5" } }
};
var LANDING_STEP = {
  name: "landing",
  urlTag: "auth.landing",
  method: "GET",
  response: "document",
  documentMarker: "<apollo-root",
  setCookies: {
    mi6: "carry.mi6",
    fte: "config.secrets.fte",
    newRetail: "config.secrets.newRetail"
  },
  redirect: {
    maxHops: 1,
    allow: [{ origin: TELEBANK_ORIGIN, paths: ["/apollo/retail3/"], exactQuery: true }]
  },
  extractsToCarry: {}
};
function logonBody(brand) {
  const context = appContext(brand);
  const id = {
    Uid: { $ref: "carry.uid" },
    ThirdIdentifierType: { $literal: "aid" },
    ThirdIdentifier: { $literal: "" },
    Password: { $literal: "" }
  };
  return { shape: { ...context, PlatformType: { $literal: "WEB" }, ...id } };
}
function encryptionKeyStep(brand) {
  const context = appContext(brand);
  const headers = loginPostHeaders(brand);
  return {
    ...ENCRYPTION_KEY_STEP,
    body: { shape: { ...context, Source: { $literal: 1 } } },
    headers
  };
}
function telebankLoginSteps(brand) {
  const prime = { ...PRIME_STEP, headers: loginHeaders(brand) };
  const logon = { ...LOGON_STEP, body: logonBody(brand), headers: loginPostHeaders(brand) };
  const landing = { ...LANDING_STEP, headers: documentHeaders(brand) };
  return [prime, encryptionKeyStep(brand), logon, landing];
}
var PipelineBankConfigTelebankFamilySteps_default = telebankLoginSteps;

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigTelebankFamily.ts
var TELEBANK_WIRE = {
  // The cookie sentinels and the cookies the steps set resolve only through it.
  nativeFetch: true,
  sessionCookies: true,
  cookieDomains: ["telebank.co.il"],
  redirectPolicy: "reject"
};
function uidFormats(brand) {
  return [
    { pattern: String.raw`\d{1,9}`, prefix: brand.shortUidPrefix, padStart: 9 },
    { pattern: String.raw`9\d{9}`, prefix: brand.longUidPrefix }
  ];
}
function cookieValues(brand) {
  const routing = { cssName: brand.cssName, language: "HEBREW", t: "P", caller: "internet" };
  return Object.freeze({ ...routing, fte: "true", newRetail: "1" });
}
function buildTelebankApiDirectCall(brand) {
  const rules = uidFormats(brand);
  const uid2 = { into: "uid", parts: ["creds.id"], op: { kind: "format", rules } };
  const uidMd5 = { into: "uidMd5", parts: ["carry.uid"], op: { kind: "md5-hex" } };
  const head = { flow: "sms-otp", envelope: {}, authScheme: "none", omitBankText: true };
  const creds = { id: "digits", password: "latin1", num: "latin1" };
  const wire = { staticHeaders: TELEBANK_STATIC_HEADERS, secrets: cookieValues(brand) };
  const steps = PipelineBankConfigTelebankFamilySteps_default(brand);
  return { ...head, ...wire, requiredCreds: creds, derivedCarry: [uid2, uidMd5], steps };
}
function buildTelebankTransport(brand) {
  const base = `${TELEBANK_ORIGIN}/`;
  const paths = {
    "auth.prime": telebankLoginPage(brand),
    "auth.encryptionKey": `${TELEBANK_ORIGIN}/Lobby/gatewayAPI/verification/getInfo`,
    "auth.logon": `${TELEBANK_ORIGIN}/Lobby/gatewayAPI/login`,
    "auth.landing": `${TELEBANK_ORIGIN}/apollo/retail3`
  };
  return { identityBase: base, graphql: base, paths, ...TELEBANK_WIRE };
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigDiscount.ts
var DISCOUNT_BRAND = {
  bankCode: "d",
  cssName: "discount",
  loginPath: "/login/",
  shortUidPrefix: "00001",
  longUidPrefix: "0000"
};
var DISCOUNT_API_DIRECT_CALL = buildTelebankApiDirectCall(DISCOUNT_BRAND);
var DISCOUNT_TRANSPORT = buildTelebankTransport(DISCOUNT_BRAND);

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Jwt/GenericJwtClaims.ts
function safeDecode(payloadB64) {
  try {
    return Buffer.from(payloadB64, "base64").toString("utf8");
  } catch {
    return false;
  }
}
function tryJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return false;
  }
}
function safeJsonParse(text) {
  const parsed = tryJsonParse(text);
  if (parsed === false || parsed === null) return false;
  return parsed;
}
function parsePayload(payloadB64) {
  const text = safeDecode(payloadB64);
  if (text === false) return false;
  return safeJsonParse(text);
}
function decodePayload(jwt) {
  const parts = jwt.split(".");
  if (parts.length < 2) return false;
  return parsePayload(parts[1]);
}
function decodeNumericClaim(jwt, field) {
  const payload = decodePayload(jwt);
  if (payload === false) return false;
  const value = payload[field];
  if (typeof value !== "number") return false;
  return value;
}
function issuerMatches(payload, issuer) {
  if (issuer === void 0) return true;
  return payload.iss === issuer;
}
function audienceMatches(payload, audience) {
  if (audience === void 0) return true;
  const claim = payload.aud;
  if (typeof claim === "string") return claim === audience;
  if (!Array.isArray(claim)) return false;
  const members = claim;
  return members.every((member) => typeof member === "string") && members.includes(audience);
}
function isJwtFresh(jwt, config) {
  const payload = decodePayload(jwt);
  if (payload === false) return false;
  if (!issuerMatches(payload, config.issuer)) return false;
  if (!audienceMatches(payload, config.audience)) return false;
  const claim = payload[config.freshnessField];
  if (typeof claim !== "number") return false;
  const nowSec = Math.floor(Date.now() / 1e3);
  return claim > nowSec + config.skewSeconds;
}

// src/Scrapers/Pipeline/Types/Procedure.ts
function succeed(value) {
  return { success: true, value };
}
function fail(errorType, errorMessage, httpStatus) {
  return attachStatus({ success: false, errorType, errorMessage }, httpStatus);
}
function attachStatus(failure, httpStatus) {
  return httpStatus === void 0 ? failure : { ...failure, httpStatus };
}
function isOk(proc) {
  return proc.success;
}
function isWafBlocked(proc) {
  if (isOk(proc)) return false;
  return proc.errorType === "WAF_BLOCKED" /* WafBlocked */;
}
function isTerminalFailure(proc) {
  if (isOk(proc)) return false;
  return isWafBlocked(proc) || proc.responseIntegrityRefusal === true;
}
function preferTerminalFailure(repair, earlier) {
  if (isOk(repair)) return earlier;
  if (isTerminalFailure(repair)) return repair;
  return earlier;
}
var AUTH_STATUSES = /* @__PURE__ */ new Set([401, 403]);
var AUTH_MARKER = /\s(?:(?:401|403):\s|HTTP (?:401|403)$)/;
function legacyMessage(proc) {
  const { httpStatus, errorMessage } = proc;
  if (httpStatus === void 0 || !AUTH_STATUSES.has(httpStatus)) return errorMessage;
  if (AUTH_MARKER.test(errorMessage)) return errorMessage;
  const status = String(httpStatus);
  return `${errorMessage} HTTP ${status}`;
}
function legacyBase(proc) {
  return {
    success: false,
    errorType: proc.errorType,
    errorMessage: legacyMessage(proc)
  };
}
function toLegacy(proc) {
  if (proc.success) return { success: true };
  return legacyBase(proc);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/PersistentAuthEnvelope.ts
var MAX_ENCODED_CHARS = 32 * 1024;
function invalidState(category) {
  return fail("GENERIC" /* Generic */, `persistent auth state invalid: ${category}`);
}
function tryDecodeUtf8(bytes) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return false;
  }
}
function decodeEnvelope(encoded) {
  if (encoded.length === 0 || encoded.length > MAX_ENCODED_CHARS) return invalidState("encoding");
  const bytes = Buffer.from(encoded, "base64url");
  if (bytes.toString("base64url") !== encoded) return invalidState("encoding");
  const text = tryDecodeUtf8(bytes);
  if (text === false) return invalidState("encoding");
  return succeed(text);
}
function tryParseObject(text) {
  try {
    const parsed = JSON.parse(text);
    const isObject = typeof parsed === "object" && parsed !== null && !Array.isArray(parsed);
    return isObject ? parsed : false;
  } catch {
    return false;
  }
}
function decodeStateObject(encoded) {
  const text = decodeEnvelope(encoded);
  if (!isOk(text)) return text;
  const raw = tryParseObject(text.value);
  if (raw === false) return invalidState("json");
  return succeed(raw);
}
function encodeStateObject(state, keys) {
  const json = JSON.stringify(state, [...keys]);
  return Buffer.from(json, "utf8").toString("base64url");
}
function hasExactKeySet(raw, keys) {
  const present = Object.keys(raw);
  if (present.length !== keys.length) return false;
  return keys.every((key) => Object.hasOwn(raw, key));
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/PersistentAuthStateRules.ts
var KIB = 1024;
var MAX_ACCOUNT_CHARS = 32;
var MAX_DEVICE_ID_CHARS = 256;
var MAX_ACCESS_TOKEN_CHARS = 16 * KIB;
var MAX_EC_KEY_CHARS = 2 * KIB;
var STATE_VERSION = 1;
var JWT_SEGMENT_COUNT = 3;
var STATE_KEYS = [
  "version",
  "provider",
  "account",
  "clientInstanceId",
  "deviceId",
  "accessToken",
  "ecPrivateKeyPkcs8Base64"
];
var UUID_V4_PATTERN = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
var BASE64URL_SEGMENT_PATTERN = /^[\w-]+$/;
function isBoundedString(value, maxChars) {
  return typeof value === "string" && value.length > 0 && value.length <= maxChars;
}
function hasExactKeys(raw) {
  return hasExactKeySet(raw, STATE_KEYS);
}
function isSupportedVersion(raw) {
  return raw.version === STATE_VERSION;
}
function isExpectedProvider(raw, expected) {
  return raw.provider === expected.provider;
}
function isExpectedAccount(raw, expected) {
  return isBoundedString(raw.account, MAX_ACCOUNT_CHARS) && raw.account === expected.account;
}
function isCanonicalInstanceId(raw) {
  const id = raw.clientInstanceId;
  return typeof id === "string" && UUID_V4_PATTERN.test(id);
}
function isBoundedDeviceId(raw) {
  return isBoundedString(raw.deviceId, MAX_DEVICE_ID_CHARS);
}
function isStructuralJwt(token) {
  const segments = token.split(".");
  if (segments.length !== JWT_SEGMENT_COUNT) return false;
  const isEncoded2 = segments.every((s) => BASE64URL_SEGMENT_PATTERN.test(s));
  if (!isEncoded2) return false;
  const exp = decodeNumericClaim(token, "exp");
  return exp !== false && Number.isFinite(exp);
}
function isBoundedJwt(raw) {
  const token = raw.accessToken;
  return isBoundedString(token, MAX_ACCESS_TOKEN_CHARS) && isStructuralJwt(token);
}
function isBoundedKeyText(raw) {
  return isBoundedString(raw.ecPrivateKeyPkcs8Base64, MAX_EC_KEY_CHARS);
}
var STATE_RULES = [
  { category: "shape", isValid: hasExactKeys },
  { category: "version", isValid: isSupportedVersion },
  { category: "provider", isValid: isExpectedProvider },
  { category: "account", isValid: isExpectedAccount },
  { category: "clientInstanceId", isValid: isCanonicalInstanceId },
  { category: "deviceId", isValid: isBoundedDeviceId },
  { category: "accessToken", isValid: isBoundedJwt },
  { category: "ecPrivateKey", isValid: isBoundedKeyText }
];

// src/Scrapers/Pipeline/Types/Option.ts
function some(value) {
  const option = { has: true, value };
  return option;
}
var NONE = Object.freeze({ has: false });
function none() {
  return NONE;
}
function isSome(opt) {
  return opt.has;
}
function unwrapOr(opt, fallback) {
  if (!opt.has) return fallback;
  return opt.value;
}

// src/Scrapers/Pipeline/Strategy/Fetch/HeaderText.ts
var FIELD_VALUE = /^[\t\x20-\x7e\x80-\xff]*$/;
var COOKIE_NAME = /^[!#$%&'*+.^`|~\w-]+$/;
function isHeaderSafe(text) {
  return FIELD_VALUE.test(text);
}
function isSendableCookie(name, value) {
  if (!COOKIE_NAME.test(name)) return false;
  const pair = `${name}${value}`;
  return isHeaderSafe(pair) && !pair.includes(";");
}

// src/Scrapers/Pipeline/Strategy/Fetch/CookieValueDecode.ts
function decodedForHeader(raw) {
  try {
    const decoded = decodeURIComponent(raw);
    return isHeaderSafe(decoded) ? some(decoded) : none();
  } catch {
    return none();
  }
}
function decodeCookieLenient(raw) {
  const decoded = decodedForHeader(raw);
  return isSome(decoded) ? decoded.value : raw;
}
function decodeCookieStrict(name, raw) {
  const decoded = decodedForHeader(raw);
  if (isSome(decoded)) return succeed(decoded.value);
  return fail("GENERIC" /* Generic */, `cookie ${name} undecodable`);
}

// src/Scrapers/Pipeline/Strategy/Fetch/CookieHeaderSentinel.ts
var COOKIE_HEADER_SENTINEL_PREFIX = "@cookie:";
var STRICT_COOKIE_HEADER_SENTINEL_PREFIX = "@cookie-strict:";
var FALLBACK_SEPARATOR = "?";
var SENTINEL_KINDS = [
  { prefix: STRICT_COOKIE_HEADER_SENTINEL_PREFIX, isStrict: true },
  { prefix: COOKIE_HEADER_SENTINEL_PREFIX, isStrict: false }
];
function splitFallback(body) {
  const at = body.indexOf(FALLBACK_SEPARATOR);
  if (at < 0) return { name: body, fallback: none() };
  const fallbackText = body.slice(at + 1);
  const fallback = some(fallbackText);
  return { name: body.slice(0, at), fallback };
}
function parseCookieSentinel(value) {
  const kind = SENTINEL_KINDS.find((k) => value.startsWith(k.prefix));
  if (kind === void 0) return none();
  const body = value.slice(kind.prefix.length);
  const parts = splitFallback(body);
  return some({ ...parts, isStrict: kind.isStrict });
}
function isCookieSentinel(value) {
  const sentinel = parseCookieSentinel(value);
  return isSome(sentinel);
}
function cookieSentinelHeaders(headers) {
  const entries = Object.entries(headers);
  const sentinels = entries.filter(([, value]) => isCookieSentinel(value));
  return Object.fromEntries(sentinels);
}
function decodeAs(sentinel, raw, reader) {
  if (sentinel.isStrict) return decodeCookieStrict(sentinel.name, raw);
  const loose = reader.loose(raw);
  return succeed(loose);
}
function decodeSentinel(sentinel, raw, reader) {
  const decoded = decodeAs(sentinel, raw, reader);
  if (!isOk(decoded)) return decoded;
  const value = some(decoded.value);
  return succeed(value);
}
function resolveSentinel(sentinel, reader) {
  const raw = reader.lookup(sentinel.name);
  const isEmpty = !isSome(raw) || raw.value === "";
  if (isEmpty && isSome(sentinel.fallback)) return succeed(sentinel.fallback);
  if (!isSome(raw)) return succeed(raw);
  return decodeSentinel(sentinel, raw.value, reader);
}
function resolveHeaderValue(value, reader) {
  const sentinel = parseCookieSentinel(value);
  const literal2 = some(value);
  if (!isSome(sentinel)) return succeed(literal2);
  return resolveSentinel(sentinel.value, reader);
}
function mergedHeader(acc, entry, value) {
  if (!isSome(value)) return succeed(acc);
  const [key] = entry;
  return succeed({ ...acc, [key]: value.value });
}
function addResolved(acc, entry, reader) {
  if (!isOk(acc)) return acc;
  const resolved = resolveHeaderValue(entry[1], reader);
  if (!isOk(resolved)) return resolved;
  return mergedHeader(acc.value, entry, resolved.value);
}
function substituteCookieHeadersBy(headers, reader) {
  const start = succeed({});
  return Object.entries(headers).reduce(
    (acc, entry) => addResolved(acc, entry, reader),
    start
  );
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigHapoalimConstants.ts
var HAPOALIM_ORIGIN = "https://iphone.bankhapoalim.co.il";
var HAPOALIM_API = `${HAPOALIM_ORIGIN}/ServerServices`;
var HAPOALIM_APP_ID = "bankApp3Generation";
var HAPOALIM_APP_VERSION = "44.3.0";
var HAPOALIM_AUTH_QUERY = `appId=${HAPOALIM_APP_ID}&mobile=ca`;
var HAPOALIM_STATIC_HEADERS = Object.freeze({
  accept: "application/json",
  mobile: "ca",
  "x-bnhp-app-version": HAPOALIM_APP_VERSION,
  "client-version-nbr": HAPOALIM_APP_VERSION,
  "x-app-name": HAPOALIM_APP_ID,
  "x-platform-type": "Android",
  "x-client-type": "mobile-app",
  "user-agent": `BankHapoalim/${HAPOALIM_APP_VERSION} (Android)`
});
var HAPOALIM_AUTH_HEADERS = HAPOALIM_STATIC_HEADERS;
var HAPOALIM_POST_HEADERS = Object.freeze({
  "x-xsrf-token": `${COOKIE_HEADER_SENTINEL_PREFIX}XSRF-TOKEN`
});
var HAPOALIM_TXNS_CONTENT_TYPE = "application/json;charset=UTF-8";
var HAPOALIM_ERRORS = ["/error", "/Error", "/errors"];
var HAPOALIM_TARGETS = [
  { origin: HAPOALIM_ORIGIN, paths: ["/ServerServices", "/authenticate"] }
];

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigHapoalimForms.ts
var EMPTY = { $literal: "" };
var FALSE_TEXT = { $literal: "false" };
var USER_CODE = { $ref: "creds.userCode" };
var PASSWORD2 = { $ref: "creds.password" };
var ORGANIZATION = { $ref: "config.secrets.organization" };
var APP_ID = { $ref: "config.secrets.appId" };
var DEVICE_SIGNATURE = {
  $join: { parts: ["carry.deviceSignature"], encode: "base64" }
};
var KDI = { $ref: "carry.kdi" };
var VERIFY_FORM = {
  organization: ORGANIZATION,
  identifier: USER_CODE,
  credentials: PASSWORD2,
  authType: EMPTY,
  flow: { $literal: "authenticate" },
  state: { $literal: "LOGON" },
  mfp: DEVICE_SIGNATURE,
  generatedDeviceID: EMPTY,
  openBanking: FALSE_TEXT,
  logintype: EMPTY,
  threadId: EMPTY,
  whatsapp: FALSE_TEXT,
  whatsappIndicator: EMPTY,
  maliciousActive: FALSE_TEXT,
  deviceid: EMPTY
};
var OTP_INIT_FORM = {
  otpchannel: { $literal: "sms" },
  flow: { $literal: "authenticate" },
  state: { $literal: "logonotp" },
  appId: APP_ID,
  target: EMPTY,
  mfp: DEVICE_SIGNATURE
};
var OTP_VERIFY_FORM = {
  appId: APP_ID,
  csrffield: { $ref: "cookie.csrfcookie" },
  flow: { $literal: "authenticate" },
  state: { $literal: "logonotp" },
  otp: { $ref: "carry.otp" },
  mfp: DEVICE_SIGNATURE
};
var ARCOTID_FORM = {
  deviceid: KDI,
  flow: { $literal: "IMPDEVREG" },
  state: { $literal: "FINISH" },
  mfp: DEVICE_SIGNATURE
};
var STEPUP_INIT_FORM = {
  deviceid: KDI,
  flow: { $literal: "IMPDEVREG" },
  state: { $literal: "STEPUPOTP" },
  appId: { $literal: "bankApp2Generationnew" },
  otpchannel: { $literal: "sms" },
  target: EMPTY,
  organization: ORGANIZATION,
  mfp: DEVICE_SIGNATURE
};
var STEPUP_VERIFY_FORM = {
  otp: { $ref: "carry.stepupOtp" },
  target: { $literal: "sms" },
  flow: { $literal: "IMPDEVREG" },
  state: { $literal: "STEPUPOTP" },
  mfp: DEVICE_SIGNATURE
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigHapoalimStepShared.ts
var AUTH_HEADERS = {
  ...PipelineBankConfigLiteralHeaders_default(HAPOALIM_AUTH_HEADERS),
  "x-b3-traceid": { $ref: "uuid" }
};
var REFUSED_STATES = {
  locked: "ACCOUNT_BLOCKED" /* AccountBlocked */,
  disabled: "ACCOUNT_BLOCKED" /* AccountBlocked */,
  reissue: "CHANGE_PASSWORD" /* ChangePassword */
};
var NEW_DEVICE = { carry: "newDevice", oneOf: ["newdevice"] };

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigHapoalimDeviceSteps.ts
var ARCOTID_STEP = {
  name: "arcotid",
  urlTag: "auth.arcotid",
  encoding: "form-utf8",
  body: { shape: ARCOTID_FORM },
  headers: AUTH_HEADERS,
  runIf: NEW_DEVICE,
  redirect: "accept",
  response: "text",
  maxTextChars: 8192,
  extractsToCarry: {}
};
var STEPUP_INIT_STEP = {
  name: "stepupInit",
  urlTag: "auth.stepupInit",
  encoding: "form-utf8",
  body: { shape: STEPUP_INIT_FORM },
  headers: AUTH_HEADERS,
  runIf: NEW_DEVICE,
  failIfPresent: HAPOALIM_ERRORS,
  extractsToCarry: { stepupPhone: "/result/phone" },
  extractRules: { stepupPhone: { type: "string", pattern: "^.{1,64}$" } }
};
var STEPUP_VERIFY_STEP = {
  name: "stepupVerify",
  urlTag: "auth.stepupVerify",
  encoding: "form-utf8",
  body: { shape: STEPUP_VERIFY_FORM },
  headers: AUTH_HEADERS,
  runIf: NEW_DEVICE,
  failIfPresent: HAPOALIM_ERRORS,
  preHook: {
    awaitCredsField: "otpCodeRetriever",
    intoCarryField: "stepupOtp",
    hintFrom: "carry.stepupPhone",
    reuse: "per-step",
    valuePattern: String.raw`^\d{4,8}$`
  },
  extractsToCarry: {},
  outcome: {
    codePointer: "/state",
    caseInsensitive: true,
    successCodes: ["finish"],
    failureMap: REFUSED_STATES,
    defaultFailure: "INVALID_OTP" /* InvalidOtp */
  }
};
var ARCOTID_AFTER_STEP = {
  name: "arcotidAfter",
  urlTag: "auth.arcotidAfter",
  encoding: "form-utf8",
  body: { shape: ARCOTID_FORM },
  headers: AUTH_HEADERS,
  runIf: NEW_DEVICE,
  failIfPresent: HAPOALIM_ERRORS,
  extractsToCarry: {},
  outcome: {
    codePointer: "/state",
    caseInsensitive: true,
    successCodes: ["finish"],
    failureMap: REFUSED_STATES,
    defaultFailure: "GENERIC" /* Generic */
  }
};
var HAPOALIM_DEVICE_STEPS = [
  ARCOTID_STEP,
  STEPUP_INIT_STEP,
  STEPUP_VERIFY_STEP,
  ARCOTID_AFTER_STEP
];
var PipelineBankConfigHapoalimDeviceSteps_default = HAPOALIM_DEVICE_STEPS;

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigHapoalimSteps.ts
var OTP_PENDING = { carry: "state", oneOf: ["logonotp"] };
var TARGET_RULE = { url: HAPOALIM_TARGETS };
var IDENTIFY_STEP = {
  name: "identify",
  urlTag: "auth.identify",
  method: "GET",
  headers: AUTH_HEADERS,
  response: "text",
  maxTextChars: 8192,
  redirect: "accept",
  extractsToCarry: {}
};
var VERIFY_STEP = {
  name: "verify",
  urlTag: "auth.verify",
  encoding: "form-utf8",
  body: { shape: VERIFY_FORM },
  headers: AUTH_HEADERS,
  failIfPresent: HAPOALIM_ERRORS,
  extractsToCarry: { state: "/state" },
  optionalExtractsToCarry: {
    kdi: { pointer: "/result/deviceID" },
    newDevice: { pointer: "/result/reason" },
    target: { pointer: "/target" }
  },
  extractRules: {
    state: { transform: "lower" },
    kdi: { type: "string", pattern: "^.{1,2048}$" },
    newDevice: { transform: "lower" },
    target: TARGET_RULE
  },
  outcome: {
    codePointer: "/state",
    caseInsensitive: true,
    successCodes: ["logonotp", "landpage"],
    failureMap: REFUSED_STATES,
    defaultFailure: "GENERIC" /* Generic */
  }
};
var OTP_INIT_STEP = {
  name: "otpInit",
  urlTag: "auth.otpInit",
  encoding: "form-utf8",
  body: { shape: OTP_INIT_FORM },
  headers: AUTH_HEADERS,
  runIf: OTP_PENDING,
  failIfPresent: HAPOALIM_ERRORS,
  extractsToCarry: { phone: "/result/phone" },
  optionalExtractsToCarry: { initState: { pointer: "/state" } },
  extractRules: {
    phone: { type: "string", pattern: "^.{1,64}$" },
    initState: { type: "string", transform: "lower", oneOf: ["logonotp"] }
  }
};
var OTP_VERIFY_STEP = {
  name: "otpVerify",
  urlTag: "auth.otpVerify",
  encoding: "form-utf8",
  body: { shape: OTP_VERIFY_FORM },
  headers: AUTH_HEADERS,
  runIf: OTP_PENDING,
  failIfPresent: HAPOALIM_ERRORS,
  preHook: {
    awaitCredsField: "otpCodeRetriever",
    intoCarryField: "otp",
    hintFrom: "carry.phone",
    requires: ["cookie.csrfcookie"],
    valuePattern: String.raw`^\d{4,8}$`
  },
  extractsToCarry: {},
  optionalExtractsToCarry: { target: { pointer: "/target" } },
  extractRules: { target: TARGET_RULE },
  outcome: {
    codePointer: "/state",
    caseInsensitive: true,
    successCodes: ["landpage"],
    failureMap: REFUSED_STATES,
    defaultFailure: "INVALID_OTP" /* InvalidOtp */
  }
};
var STEP1_STEP = {
  name: "step1",
  urlTag: "auth.step1",
  method: "GET",
  response: "text",
  redirectRefusalIsAuthRejected: {
    statuses: [302],
    origin: HAPOALIM_ORIGIN,
    path: "/invalid_session"
  },
  textCaptures: { bankError: { pattern: String.raw`"[Ee]rrors?"\s*:`, group: 0, absent: true } },
  extractsToCarry: {}
};
var HAPOALIM_STEPS = [
  IDENTIFY_STEP,
  VERIFY_STEP,
  OTP_INIT_STEP,
  OTP_VERIFY_STEP,
  STEP1_STEP,
  ...PipelineBankConfigHapoalimDeviceSteps_default
];
var HAPOALIM_RESUME_STEP_INDEX = HAPOALIM_STEPS.indexOf(STEP1_STEP);

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigHapoalim.ts
var HAPOALIM_SECRETS = {
  organization: "106402333",
  appId: HAPOALIM_APP_ID
};
var HAPOALIM_STEP1_PARAMS = {
  deviceType: "samsung SM-S918B",
  OSVersion: "34",
  OSType: "Android",
  versionNumber: "44.3.0",
  deviceTypeCode: "331",
  isRootedDevice: "false"
};
var HAPOALIM_STEP1_QUERY = new URLSearchParams({
  appId: HAPOALIM_APP_ID,
  ...HAPOALIM_STEP1_PARAMS
}).toString();
var HAPOALIM_API_DIRECT_CALL = {
  flow: "sms-otp",
  envelope: {},
  authScheme: "none",
  omitBankText: true,
  staticHeaders: HAPOALIM_STATIC_HEADERS,
  requiredCreds: { userCode: "nonEmpty", password: "nonEmpty" },
  secrets: HAPOALIM_SECRETS,
  seedCarryFromCreds: ["deviceSeed", "deviceSignature"],
  deviceIdentity: {
    credential: "deviceSignature",
    format: "risk-minder-mfp",
    seedSlot: "deviceSeed",
    scopeField: "userCode"
  },
  // The app session jar plus the per-user device seed. `step1-mobile` checks
  // the session; a refused one falls back to one cold app login that reuses
  // the same seed and sends none of the stored cookies.
  warmStart: {
    kind: "carry-bundle",
    credsField: "otpLongTermToken",
    fromStepIndex: HAPOALIM_RESUME_STEP_INDEX,
    validation: "bank-call",
    provider: "hapoalim-app",
    accountFields: ["userCode"],
    slots: ["deviceSeed"],
    maxTokenChars: MAX_ACCESS_TOKEN_CHARS,
    cookies: true,
    coldFallback: "auth-rejected"
  },
  steps: HAPOALIM_STEPS
};
var HAPOALIM_TRANSPORT = {
  identityBase: `${HAPOALIM_ORIGIN}/`,
  // Hapoalim has no GraphQL; graphql names the data API to satisfy the type.
  graphql: `${HAPOALIM_API}/`,
  paths: {
    "auth.identify": `${HAPOALIM_ORIGIN}/authenticate/init?${HAPOALIM_AUTH_QUERY}`,
    "auth.verify": `${HAPOALIM_ORIGIN}/authenticate/verify?${HAPOALIM_AUTH_QUERY}`,
    "auth.otpInit": `${HAPOALIM_ORIGIN}/authenticate/logonotp/init?${HAPOALIM_AUTH_QUERY}`,
    "auth.otpVerify": `${HAPOALIM_ORIGIN}/authenticate/logonotp/verify?${HAPOALIM_AUTH_QUERY}`,
    "auth.step1": `${HAPOALIM_API}/step1-mobile?${HAPOALIM_STEP1_QUERY}`,
    "auth.arcotid": `${HAPOALIM_ORIGIN}/arcotid/download?${HAPOALIM_AUTH_QUERY}`,
    "auth.stepupInit": `${HAPOALIM_ORIGIN}/stepup/otp/init?${HAPOALIM_AUTH_QUERY}`,
    "auth.stepupVerify": `${HAPOALIM_ORIGIN}/stepup/otp/verify?${HAPOALIM_AUTH_QUERY}`,
    "auth.arcotidAfter": `${HAPOALIM_ORIGIN}/arcotid/download?${HAPOALIM_AUTH_QUERY}`
  },
  nativeFetch: true,
  sessionCookies: true,
  cookieDomains: ["bankhapoalim.co.il"],
  redirectPolicy: "reject",
  statusPolicy: { 204: "empty", 203: "fail", 206: "fail", 207: "fail" },
  omitBankText: HAPOALIM_API_DIRECT_CALL.omitBankText
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigIsracard.ts
var ISRACARD_API_DIRECT_CALL = buildRingApiDirectCall(ISRACARD_RING);
var ISRACARD_TRANSPORT = buildRingTransport(ISRACARD_RING);

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/IApiDirectScrapeShape.ts
var BALANCE_UNKNOWN = "balance-unknown";
var BANK_CALENDAR_TIMEZONE = "Asia/Jerusalem";
var BANK_DAY_FORMAT = "YYYY-MM-DD";
function parseInBankZone(value, formats, strict = false) {
  return moment.tz(value, formats, strict, BANK_CALENDAR_TIMEZONE);
}
function bankMomentOfInstant(value, strict = false) {
  if (value instanceof Date) return moment(value).tz(BANK_CALENDAR_TIMEZONE);
  return moment.tz(value, moment.ISO_8601, strict, BANK_CALENDAR_TIMEZONE);
}
function bankDayOfInstant(value) {
  const inZone = bankMomentOfInstant(value);
  if (!inZone.isValid()) return false;
  return inZone.format(BANK_DAY_FORMAT);
}

// src/Scrapers/Pipeline/Mediator/Scrape/BankMonth.ts
var MIN_MONTH = 1;
var MAX_MONTH = 12;
function validatedMonth(year, month) {
  if (!Number.isInteger(year) || !Number.isInteger(month)) return false;
  if (month < MIN_MONTH || month > MAX_MONTH) return false;
  return { year, month };
}
function bankMonthOfInstant(value) {
  const inBank = bankMomentOfInstant(value);
  if (!inBank.isValid()) return false;
  const year = inBank.year();
  const month = inBank.month() + 1;
  return validatedMonth(year, month);
}
function shiftBankMonth(value, amount) {
  const index = value.year * 12 + value.month - 1 + amount;
  const year = Math.floor(index / 12);
  const month = (index % 12 + 12) % 12 + 1;
  return { year, month };
}
function shiftBankInstant(value, amount) {
  const inBank = bankMomentOfInstant(value);
  if (!inBank.isValid()) return false;
  return inBank.add(amount, "months").toDate();
}
function monthStartLabel(value) {
  const year = String(value.year).padStart(4, "0");
  const month = String(value.month).padStart(2, "0");
  return `${year}-${month}-01`;
}
function bankMonthBounds(value) {
  const label = monthStartLabel(value);
  const startMoment = parseInBankZone(label, BANK_DAY_FORMAT, true);
  const endMoment = startMoment.clone();
  endMoment.endOf("month").endOf("day");
  return { start: startMoment.toDate(), end: endMoment.toDate() };
}

// src/Scrapers/Pipeline/Mediator/Scrape/MonthRangeBudget.ts
var MAX_MONTH_REQUESTS = 300;
function monthIndex(value) {
  return value.year * 12 + value.month - 1;
}
function boundedMonthCount(first, last) {
  const count = monthIndex(last) - monthIndex(first) + 1;
  if (!Number.isSafeInteger(count) || count > MAX_MONTH_REQUESTS) return false;
  return Math.max(0, count);
}

// src/Scrapers/Pipeline/Mediator/Scrape/ScrapeWindowEnd.ts
function readBound(ctx) {
  const slot = ctx.windowEnd;
  if (slot === void 0) return none();
  return slot;
}
function scrapeWindowEnd(ctx) {
  const bound = readBound(ctx);
  const now = /* @__PURE__ */ new Date();
  return unwrapOr(bound, now);
}
var ScrapeWindowEnd_default = scrapeWindowEnd;

// src/Scrapers/Pipeline/Types/ScraperDefaults.ts
var DEFAULT_FUTURE_MONTHS = 1;
function getFutureMonths(options) {
  return options.futureMonthsToScrape ?? DEFAULT_FUTURE_MONTHS;
}
var ScraperDefaults_default = getFutureMonths;

// src/Scrapers/Pipeline/Banks/_Shared/CardIssuer/CardIssuerShapeTxns.ts
function startMonth(ctx) {
  return bankMomentOfInstant(ctx.options.startDate).startOf("month");
}
function offsetOf(cursor) {
  const offset = cursor === false ? 0 : cursor;
  return offset;
}
function monthAt(ctx, offset) {
  return startMonth(ctx).add(offset, "months");
}
function billingMonthAt(ctx, offset) {
  const mm = monthAt(ctx, offset).format("MM/YYYY");
  return `01/${mm}`;
}
function effectiveFutureMonths(ctx, floor) {
  const requested = ScraperDefaults_default(ctx.options);
  return Math.max(requested, floor ?? requested);
}
function requestEndMonth(ctx, floor) {
  const future = effectiveFutureMonths(ctx, floor);
  const windowEnd = ScrapeWindowEnd_default(ctx);
  const end = shiftBankInstant(windowEnd, future);
  if (end === false) return false;
  return bankMonthOfInstant(end);
}
function validateCardIssuerPlan(ctx, floor) {
  const first = bankMonthOfInstant(ctx.options.startDate);
  if (first === false) return succeed(void 0);
  const last = requestEndMonth(ctx, floor);
  const count = last === false ? false : boundedMonthCount(first, last);
  if (count !== false && count > 0) return succeed(void 0);
  const limit = String(MAX_MONTH_REQUESTS);
  const message = `Card issuer: invalid or oversized month plan (limit ${limit})`;
  return fail("GENERIC" /* Generic */, message);
}
function lastOffset(ctx, floor) {
  const future = effectiveFutureMonths(ctx, floor);
  const windowEnd = ScrapeWindowEnd_default(ctx);
  const end = bankMomentOfInstant(windowEnd).add(future, "months").startOf("month");
  const start = startMonth(ctx);
  return end.diff(start, "months");
}
function nextCursorOf(offset, ceiling) {
  return offset < ceiling ? offset + 1 : false;
}

// src/Scrapers/Pipeline/Types/Domain/WKUrl.ts
var WK_URL_GROUP_PATTERN = /^[A-Z][A-Z0-9]*(?:\.[A-Z][A-Z0-9]*){0,7}$/i;
function isValidWkUrlGroup(value) {
  return WK_URL_GROUP_PATTERN.test(value);
}

// src/Scrapers/Pipeline/Registry/WK/UrlsWK.ts
var WK_URLS = /* @__PURE__ */ new Map();
var isFrozen = false;
function ensureFrozen() {
  isFrozen = true;
  return true;
}
function assertValidGroup(group) {
  if (!isValidWkUrlGroup(group)) throw new ScraperError(`invalid WK url group: ${group}`);
  return true;
}
function bankMapFor(group) {
  const existing = WK_URLS.get(group);
  if (existing) return existing;
  const created = /* @__PURE__ */ new Map();
  WK_URLS.set(group, created);
  return created;
}
function registerWkUrl(group, bankHint, url) {
  if (isFrozen) {
    throw new ScraperError(`WK URL registry is frozen; refused ${group}/${bankHint}`);
  }
  assertValidGroup(group);
  const inner = bankMapFor(group);
  inner.set(bankHint, url);
  return true;
}
function isLiteralUrl(tag) {
  return tag.startsWith("http://") || tag.startsWith("https://");
}
function literalUrl(url) {
  return url;
}
function resolveWkUrl(group, bankHint) {
  ensureFrozen();
  if (isLiteralUrl(group)) return succeed(group);
  const inner = WK_URLS.get(group);
  const hit = inner?.get(bankHint);
  if (!hit) return fail("GENERIC" /* Generic */, `unknown WK url: ${group}/${bankHint}`);
  return succeed(hit);
}

// src/Scrapers/Pipeline/Banks/_Shared/Ring/RingShapeExtract.ts
var RING_DECLARED_ROWS = [
  {
    groups: "data.israelAbroadVouchers.outOfStatementChargeDateVouchers",
    rows: "immediateVouchersCurrencyDate",
    count: "totalVouchersCurrencyDate.countImmediateVouchers"
  }
];
function approvedRows(data) {
  return data.approvals?.approvedTransactions ?? [];
}
function voucherRows(data) {
  return data.israelAbroadVouchers?.vouchers?.israelAbroadVouchersList ?? [];
}
function outOfStatementRows(data) {
  const groups = data.israelAbroadVouchers?.outOfStatementChargeDateVouchers ?? [];
  return groups.flatMap((group) => group.immediateVouchersCurrencyDate ?? []);
}
function mergeRingRows(body) {
  const data = body.data;
  if (!data) return [];
  const approved = approvedRows(data);
  const vouchers = voucherRows(data);
  const outOfStatement = outOfStatementRows(data);
  return [...approved, ...vouchers, ...outOfStatement];
}

// src/Scrapers/Pipeline/Banks/_Shared/Ring/RingShapeTxns.ts
var TXNS_SERVICE_URL = "11/v3-transactions/v1.1.0/GetTransactionsList";
function txnData(card, billingMonth) {
  return {
    card4Number: card.card4Number,
    isNextBillingDate: true,
    cardStatus: 0,
    billingMonth,
    companyCode: card.companyCode,
    isPartner: false
  };
}
function gatewayBody(card, billingMonth) {
  return { serviceUrl: TXNS_SERVICE_URL, Data: txnData(card, billingMonth) };
}
function gatewayUrl(ring) {
  return literalUrl(`${ring.base}/GatewayV2`);
}
function txnsVars(card, cursor, ctx) {
  const offset = offsetOf(cursor);
  const billingMonth = billingMonthAt(ctx, offset);
  return gatewayBody(card, billingMonth);
}
function txnsExtractPage(args) {
  const rows = mergeRingRows(args.body);
  const offset = offsetOf(args.cursor);
  const ceiling = lastOffset(args.ctx);
  const nextCursor = nextCursorOf(offset, ceiling);
  return { items: rows, nextCursor };
}

// src/Scrapers/Pipeline/Banks/_Shared/Ring/RingShapeBalance.ts
var NO_NEXT_DEBIT = 0;
function nextDebitMonth(today, paymentDay) {
  const isPast = paymentDay !== false && today.date() > paymentDay;
  const month = today.clone().startOf("month").add(isPast ? 1 : 0, "months");
  return `01/${month.format("MM/YYYY")}`;
}
function balanceVars(card) {
  const today = bankMomentOfInstant(/* @__PURE__ */ new Date());
  const month = nextDebitMonth(today, card.paymentDay);
  return gatewayBody(card, month);
}
function vouchersOf(body) {
  const resp = body;
  return resp.data?.israelAbroadVouchers?.vouchers ?? false;
}
function isFigure(value) {
  return typeof value === "number" && Number.isFinite(value);
}
function statementFigureOf(vouchers) {
  const figure = vouchers.totalForStatement?.totalIlsBillingDate;
  return isFigure(figure) ? figure : false;
}
function balanceIsAbsent(body, card) {
  if (card.paymentDay === false) return true;
  const vouchers = vouchersOf(body);
  const isMalformed = vouchers !== false && statementFigureOf(vouchers) === false;
  return isMalformed;
}
function nextDebitOf(body) {
  const vouchers = vouchersOf(body);
  if (vouchers === false) return NO_NEXT_DEBIT;
  const figure = statementFigureOf(vouchers);
  return figure === false ? NO_NEXT_DEBIT : figure;
}

// src/Scrapers/Pipeline/Banks/_Shared/Ring/RingShapeCards.ts
var CARDS_SERVICE = "CardsList_102Digital";
var CARD_4_WIDTH = 4;
var CARD_4_DIGITS = /^\d{4}$/;
var FIRST_DAY = 1;
var LAST_DAY = 31;
var NO_CARDS = [];
function cardsVars() {
  return { walletId: RING_WALLET_ID, reqName: CARDS_SERVICE };
}
function cardsUrl(ring) {
  const query = `serviceName=${CARDS_SERVICE}&applicationId=${ring.applicationId}`;
  return literalUrl(`${ring.base}/service?${query}`);
}
function paymentDayOf(raw) {
  const day = Number(raw ?? Number.NaN);
  const isDay = Number.isInteger(day) && day >= FIRST_DAY && day <= LAST_DAY;
  return isDay ? day : false;
}
function card4Of(raw) {
  const isNumeric = typeof raw === "number";
  const text = isNumeric ? String(raw).padStart(CARD_4_WIDTH, "0") : raw ?? "";
  return CARD_4_DIGITS.test(text) ? text : false;
}
function toCard(raw, companyCode) {
  const card4Number = card4Of(raw.cardNumber);
  if (card4Number === false) return false;
  const paymentDay = paymentDayOf(raw.paymentDate);
  return { card4Number, paymentDay, companyCode };
}
function isCard(card) {
  return card !== false;
}
function trustedCards(mapped) {
  return mapped.every(isCard) ? mapped : NO_CARDS;
}
function buildExtractCards(ring) {
  const companyCode = Number(ring.companyCode);
  return (args) => {
    const resp = args.body;
    const rows = resp.CardsList_102DigitalBean?.Table1 ?? [];
    const mapped = rows.map((raw) => toCard(raw, companyCode));
    return trustedCards(mapped);
  };
}
function accountNumberOf(card) {
  return card.card4Number;
}
function bcKeyOf(ctx) {
  if (!isSome(ctx.apiMediator)) return "";
  const session = ctx.apiMediator.value.getSessionContext();
  const bcKey = session.bcKey;
  return typeof bcKey === "string" ? bcKey : "";
}
function buildRingHeaders(ring) {
  const statics = ringStaticHeaders(ring);
  return (ctx) => {
    const bckey = bcKeyOf(ctx);
    return { ...statics, BCKey: bckey, TraceIdentifier: randomUUID() };
  };
}

// src/Scrapers/Pipeline/Banks/_Shared/Ring/RingShape.ts
var SERVICE_STATUS = { "1": "ok", "-2": "expired" };
var REFUSAL_MESSAGE = {
  expired: "ring session expired",
  refused: "ring call refused"
};
function isEnvelope(body) {
  return typeof body === "object" && body !== null;
}
function verdictOf(body) {
  if (!isEnvelope(body)) return "refused";
  const header = body.Header;
  if (header === void 0 || header === null) return body.isSuccess === true ? "ok" : "refused";
  const status = String(header.Status);
  return Object.hasOwn(SERVICE_STATUS, status) ? SERVICE_STATUS[status] : "refused";
}
function checkRingBody(body) {
  const verdict = verdictOf(body);
  if (verdict === "ok") return succeed(body);
  const failure = fail("GENERIC" /* Generic */, REFUSAL_MESSAGE[verdict]);
  return verdict === "expired" ? { ...failure, authRejected: true } : failure;
}
function ringPost(urlTag, headers) {
  return { urlTag, method: "POST", extraHeaders: headers };
}
function cardsStep(ring, headers) {
  const url = cardsUrl(ring);
  const call = ringPost(url, headers);
  const extractAccounts9 = buildExtractCards(ring);
  return { buildVars: cardsVars, extractAccounts: extractAccounts9, ...call };
}
function balanceStep(gateway) {
  return {
    buildVars: balanceVars,
    isAbsent: balanceIsAbsent,
    extract: nextDebitOf,
    // A failed call keeps the card and its transactions and publishes no
    // balance, rather than a 0 the issuer never sent.
    fallbackOnFail: BALANCE_UNKNOWN,
    ...gateway
  };
}
function txnsStep(stance, gateway) {
  return {
    buildVars: txnsVars,
    extractPage: txnsExtractPage,
    validatePlan: validateCardIssuerPlan,
    windowNarrowing: stance,
    declaredRowSpecs: RING_DECLARED_ROWS,
    ...gateway
  };
}
function ringSteps(args) {
  const headers = buildRingHeaders(args.ring);
  const gatewayTag = gatewayUrl(args.ring);
  const gateway = ringPost(gatewayTag, headers);
  return {
    customer: cardsStep(args.ring, headers),
    balance: balanceStep(gateway),
    transactions: txnsStep(args.windowNarrowing, gateway)
  };
}
function makeRingShape(args) {
  return {
    stepName: args.stepName,
    accountNumberOf,
    isCardIssuer: true,
    checkBody: checkRingBody,
    ...ringSteps(args)
  };
}
var RingShape_default = makeRingShape;

// src/Scrapers/Pipeline/Banks/Amex/scrape/AmexShape.ts
var AMEX_SHAPE = RingShape_default({
  stepName: "AmexScrape",
  windowNarrowing: "periodEnumeration",
  ring: AMEX_RING
});
var AmexShape_default = AMEX_SHAPE;
var USER_DATA_PATH = "/MatafAngularRestApiService/rest/utils/userData";
var BFF_BASE = "/appsng/bff-balancetransactions/api/v1/transactions";
function uid() {
  return randomUUID();
}
function balanceExtract(body) {
  const resp = body;
  return resp.currentBalance ?? resp.withdrawableBalance ?? 0;
}
function noVars() {
  return {};
}
function balanceUrl(cfg, acct) {
  const path5 = `${BFF_BASE}/balances/${String(acct.accountType)}`;
  return literalUrl(`${cfg.apiOrigin}${path5}?uid=${uid()}`);
}

// src/Scrapers/Pipeline/Banks/_Shared/FibiGroup/FibiGroupShapeAccounts.ts
var NO_ACCOUNT_TYPE = "FIBI accountType lookup returned no usable type code";
var NO_ACCOUNT_NUMBER = "FIBI userData row has no wire-usable account number";
var NO_BRANCH = "FIBI userData row is missing its branch code";
var EMPTY_SECONDARY = Object.freeze({});
function isPositiveInt(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}
function isFilledText(value) {
  return typeof value === "string" && value.trim() !== "";
}
function isWireNumber(value) {
  if (!isFilledText(value)) return false;
  const numeric = Number(value);
  return isPositiveInt(numeric);
}
function typeOf(secondary) {
  const resp = secondary;
  const code = resp.accountType?.[0]?.accountType;
  if (!isPositiveInt(code)) throw new ScraperError(NO_ACCOUNT_TYPE);
  return code;
}
function chooseAccounts(rows) {
  const selected = rows.filter((r) => r.selected === true);
  return selected.length > 0 ? selected : rows;
}
function toAcct(row, accountType) {
  const { account, branch } = row;
  if (!isWireNumber(account)) throw new ScraperError(NO_ACCOUNT_NUMBER);
  if (!isFilledText(branch)) throw new ScraperError(NO_BRANCH);
  return { accountNumber: account, branch, accountType };
}
function extractAccounts(args) {
  const rows = args.body.accounts ?? [];
  const chosen = chooseAccounts(rows);
  if (chosen.length === 0) return [];
  const accountType = typeOf(args.secondaryBody ?? EMPTY_SECONDARY);
  return chosen.map((row) => toAcct(row, accountType));
}
function accountNumberOf2(acct) {
  return acct.accountNumber;
}
function customerUrl(cfg) {
  return literalUrl(`${cfg.apiOrigin}${USER_DATA_PATH}?uid=${uid()}`);
}
function secondaryUrl(cfg) {
  return literalUrl(`${cfg.apiOrigin}${BFF_BASE}/accountType?uid=${uid()}`);
}
var TXN_ID_HEADER = "X-FIBI-Transaction-Id";
var PORTAL_HEADERS = { Accept: "application/json", "User-Agent": FIBI_UA };
var NO_SESSION = {};
function sessionOf(ctx) {
  if (!isSome(ctx.apiMediator)) return NO_SESSION;
  return ctx.apiMediator.value.getSessionContext();
}
function textOf(session, slot) {
  const value = session[slot];
  return typeof value === "string" ? value : "";
}
function fibiCallHeaders(ctx) {
  const txnId = randomUUID();
  const headers = { [TXN_ID_HEADER]: txnId };
  const session = sessionOf(ctx);
  const authorization = textOf(session, "authorization");
  if (authorization === "") return headers;
  return { ...headers, Authorization: authorization, ...PORTAL_HEADERS };
}

// src/Scrapers/Pipeline/Banks/_Shared/FibiGroup/FibiGroupShapeTxns.ts
var TXN_DATE_FMT = "YYYY-MM-DD";
var TXN_ORDER = 0;
var TXN_LANGUAGE = "HEB";
function startOf(ctx) {
  return bankMomentOfInstant(ctx.options.startDate).format(TXN_DATE_FMT);
}
function endOf(ctx) {
  const windowEnd = ScrapeWindowEnd_default(ctx);
  return bankMomentOfInstant(windowEnd).format(TXN_DATE_FMT);
}
function accountFields(acct) {
  const accountNumber = Number(acct.accountNumber);
  return { accountNumber, accountType: acct.accountType, branch: acct.branch };
}
function buildInitialRequest(acct, ctx) {
  const window = { startDate: startOf(ctx), endDate: endOf(ctx) };
  return { ...accountFields(acct), ...window, order: TXN_ORDER, language: TXN_LANGUAGE };
}
function txnsVars2(acct, _cursor, ctx) {
  return { initialRequest: buildInitialRequest(acct, ctx) };
}
function rowsOf(resp) {
  const rows = resp.transactions;
  return Array.isArray(rows) ? rows : [];
}
function txnsExtractPage2(args) {
  const resp = args.body;
  return { items: rowsOf(resp), nextCursor: false };
}
function txnsUrl(cfg) {
  return literalUrl(`${cfg.apiOrigin}${BFF_BASE}/list`);
}

// src/Scrapers/Pipeline/Banks/_Shared/FibiGroup/FibiGroupShape.ts
function customerOf(origin) {
  return {
    buildVars: noVars,
    extractAccounts,
    /**
     * userData URL with a fresh uid.
     * @returns Brand-bound userData URL.
     */
    urlTag: () => customerUrl(origin),
    /**
     * Session accountType URL with a fresh uid.
     * @returns Brand-bound accountType URL.
     */
    secondaryUrlTag: () => secondaryUrl(origin),
    method: "GET",
    extraHeaders: fibiCallHeaders
  };
}
function balanceOf(origin) {
  return {
    buildVars: noVars,
    extract: balanceExtract,
    /**
     * Balance URL for one account.
     * @param acct - FIBI account.
     * @returns Brand-bound balances URL.
     */
    urlTag: (acct) => balanceUrl(origin, acct),
    method: "GET",
    extraHeaders: fibiCallHeaders
  };
}
function transactionsOf(args, origin) {
  return {
    buildVars: txnsVars2,
    extractPage: txnsExtractPage2,
    windowNarrowing: args.windowNarrowing,
    /**
     * Fixed transactions-list URL.
     * @returns Brand-bound transactions-list URL.
     */
    urlTag: () => txnsUrl(origin),
    method: "POST",
    extraHeaders: fibiCallHeaders
  };
}
function makeFibiGroupShape(args) {
  const origin = { apiOrigin: args.brand.origin };
  return {
    stepName: args.stepName,
    accountNumberOf: accountNumberOf2,
    customer: customerOf(origin),
    balance: balanceOf(origin),
    transactions: transactionsOf(args, origin)
  };
}
var FibiGroupShape_default = makeFibiGroupShape;

// src/Scrapers/Pipeline/Banks/Beinleumi/scrape/BeinleumiShape.ts
var BEINLEUMI_SHAPE = FibiGroupShape_default({
  brand: BEINLEUMI_BRAND,
  stepName: "BeinleumiScrape",
  windowNarrowing: "windowEnd"
});
var BeinleumiShape_default = BEINLEUMI_SHAPE;

// src/Scrapers/Pipeline/Banks/_Shared/TelebankGroup/TelebankGroupShapeCheck.ts
var MAX_ACCOUNTS = 8;
var ACCOUNT_ID = /^[\w-]{1,128}$/;
var TITAN_REFUSAL = {
  notObject: "titan answer not an object",
  actionRequired: "titan answer action required",
  error: "titan answer error",
  accounts: "titan accounts unverified",
  accountIds: "titan account ids invalid",
  budget: "titan accounts over budget",
  txns: "titan transactions unverified"
};
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isSet(value) {
  return value !== void 0 && value !== null;
}
function envelopeVerdict(body) {
  if (!isRecord(body)) return "notObject";
  if (isSet(body.actionRequired)) return "actionRequired";
  if (isSet(body.Error) || isSet(body.error)) return "error";
  return "ok";
}
function accountIdOf(row) {
  if (!isRecord(row) || !isRecord(row.NewAccountInfo)) return "";
  return row.NewAccountInfo.AccountID;
}
function isAccountId(value) {
  return typeof value === "string" && ACCOUNT_ID.test(value);
}
function accountsVerdict(container) {
  const rows = isRecord(container) ? container.UserAccounts : void 0;
  if (!Array.isArray(rows) || rows.length === 0) return "accounts";
  const ids = rows.map(accountIdOf);
  const isUnique = new Set(ids).size === ids.length;
  if (!isUnique || !ids.every(isAccountId)) return "accountIds";
  return ids.length > MAX_ACCOUNTS ? "budget" : "ok";
}
function txnsVerdict(container) {
  const rows = isRecord(container) ? container.OperationEntry : void 0;
  const isRecordList = Array.isArray(rows) && rows.every(isRecord);
  return isRecordList ? "ok" : "txns";
}
var CONTAINER_RULES = {
  UserAccountsData: accountsVerdict,
  CurrentAccountLastTransactions: txnsVerdict
};
function containersVerdict(body) {
  const present = Object.keys(CONTAINER_RULES).filter((key) => Object.hasOwn(body, key));
  const verdicts = present.map((key) => CONTAINER_RULES[key](body[key]));
  return verdicts.find((verdict) => verdict !== "ok") ?? "ok";
}
function checkTitanBody(body) {
  const envelope = envelopeVerdict(body);
  const verdict = envelope === "ok" ? containersVerdict(body) : envelope;
  if (verdict === "ok") return succeed(body);
  return fail("GENERIC" /* Generic */, TITAN_REFUSAL[verdict]);
}
var TelebankGroupShapeCheck_default = checkTitanBody;

// src/Scrapers/Pipeline/Banks/_Shared/TelebankGroup/TelebankGroupShapeHelpers.ts
var TITAN_API = `${TELEBANK_ORIGIN}/Titan/gatewayAPI`;
function toAcct2(a) {
  const accountId2 = a.NewAccountInfo?.AccountID ?? "";
  return { accountId: accountId2, displayNumber: a.FormatAccountID ?? accountId2 };
}
function extractAccounts2(args) {
  const resp = args.body;
  const rows = resp.UserAccountsData?.UserAccounts ?? [];
  return rows.map(toAcct2).filter((acct) => acct.accountId.length > 0);
}
function accountNumberOf3(acct) {
  return acct.displayNumber;
}
function callAccountIdOf(acct) {
  return acct.accountId;
}
function titanHeaders(_ctx, call) {
  const accountnumber = call.accountId ?? "";
  return { ...TELEBANK_STATIC_HEADERS, ...TELEBANK_TITAN_HEADERS, accountnumber };
}
function balanceExtract2(body) {
  const info = body.AccountInfoAndBalance;
  return info?.AccountBalance ?? info?.AccountAvailableBalance ?? 0;
}
function customerUrl2() {
  return literalUrl(`${TITAN_API}/userAccountsData?FetchAccountsNickName=true&FirstTimeEntry=true`);
}
function balanceUrl2(acct) {
  return literalUrl(`${TITAN_API}/accountDetails/infoAndBalance/${acct.accountId}`);
}
function noVars2() {
  return {};
}

// src/Scrapers/Pipeline/Banks/_Shared/TelebankGroup/TelebankGroupShapeTxns.ts
var TITAN_DATE_FMT = "YYYYMMDD";
var FULL_TXN_QUERY = "IsCategoryDescCode=True&IsTransactionDetails=True&IsEventNames=True&IsFutureTransactionFlag=True";
function fromDateOf(ctx) {
  return bankMomentOfInstant(ctx.options.startDate).format(TITAN_DATE_FMT);
}
function txnsUrl2(acct, _cursor, ctx) {
  const path5 = `${TITAN_API}/lastTransactions/transactions/${acct.accountId}/Date`;
  return literalUrl(`${path5}?${FULL_TXN_QUERY}&FromDate=${fromDateOf(ctx)}`);
}
function txnsExtractPage3(args) {
  const resp = args.body;
  const rows = resp.CurrentAccountLastTransactions?.OperationEntry ?? [];
  return { items: rows, nextCursor: false };
}
function txnsVars3() {
  return {};
}

// src/Scrapers/Pipeline/Banks/_Shared/TelebankGroup/TelebankGroupShape.ts
var CUSTOMER_STEP = {
  buildVars: noVars2,
  extractAccounts: extractAccounts2,
  urlTag: customerUrl2,
  method: "GET",
  extraHeaders: titanHeaders
};
var BALANCE_STEP = {
  buildVars: noVars2,
  extract: balanceExtract2,
  urlTag: balanceUrl2,
  method: "GET",
  extraHeaders: titanHeaders
};
function transactionsOf2(args) {
  return {
    buildVars: txnsVars3,
    extractPage: txnsExtractPage3,
    windowNarrowing: args.windowNarrowing,
    urlTag: txnsUrl2,
    method: "GET",
    extraHeaders: titanHeaders
  };
}
function brandSteps(args) {
  const transactions = transactionsOf2(args);
  return { customer: CUSTOMER_STEP, balance: BALANCE_STEP, transactions };
}
function makeTelebankGroupShape(args) {
  return {
    stepName: args.stepName,
    accountNumberOf: accountNumberOf3,
    callAccountIdOf,
    checkBody: TelebankGroupShapeCheck_default,
    ...brandSteps(args)
  };
}
var TelebankGroupShape_default = makeTelebankGroupShape;

// src/Scrapers/Pipeline/Banks/Discount/scrape/DiscountShape.ts
var DISCOUNT_SHAPE = TelebankGroupShape_default({
  stepName: "DiscountScrape",
  windowNarrowing: "lowerBoundOnly"
});
var DiscountShape_default = DISCOUNT_SHAPE;

// src/Scrapers/Pipeline/Banks/Hapoalim/scrape/HapoalimShapeHelpers.ts
function isOpen(a) {
  return a.accountClosingReasonCode === 0;
}
function toAcct3(a) {
  const parts = [a.bankNumber, a.branchNumber, a.accountNumber];
  return { composite: parts.map((p) => String(p ?? "")).join("-") };
}
function extractAccounts3(args) {
  const rows = args.body;
  return (rows ?? []).filter(isOpen).map(toAcct3);
}
function accountNumberOf4(acct) {
  return acct.composite;
}
function balanceExtract3(body) {
  const resp = body;
  return resp.currentBalance ?? resp.withdrawalBalance ?? 0;
}
function customerUrl3() {
  return literalUrl(`${HAPOALIM_API}/general/accounts?appId=${HAPOALIM_APP_ID}&lang=he`);
}
function balanceUrl3(acct) {
  const path5 = `${HAPOALIM_API}/current-account/composite/balanceAndCreditLimit`;
  return literalUrl(
    `${path5}?appId=${HAPOALIM_APP_ID}&partyCurrentAccount=${acct.composite}&lang=he`
  );
}
function noVars3() {
  return {};
}

// src/Scrapers/Pipeline/Logging/ChildLoggerState.ts
function passthroughBindings(bindings) {
  return bindings;
}
function findSymbol(target, description) {
  const match = Object.getOwnPropertySymbols(target).find(
    (sym) => sym.description === description
  );
  if (match) return match;
  const proto = Reflect.getPrototypeOf(target) ?? false;
  return proto ? findSymbol(proto, description) : false;
}
function captureChindings(child2) {
  const sym = findSymbol(child2, "pino.chindings");
  if (!sym) return false;
  const raw = Reflect.get(child2, sym);
  if (typeof raw !== "string") return false;
  return raw;
}
function captureBindingsFormatter(child2) {
  const sym = findSymbol(child2, "pino.formatters");
  if (!sym) return false;
  const table = Reflect.get(child2, sym);
  return typeof table?.bindings === "function" ? table.bindings : false;
}
function restoreChindings(child2, chindings) {
  if (chindings === false) return false;
  const sym = findSymbol(child2, "pino.chindings");
  if (!sym) return false;
  return Reflect.set(child2, sym, chindings);
}
function optionsForBuild(chindings, options) {
  if (chindings === false) return options ?? false;
  return { ...options, formatters: { ...options?.formatters, bindings: passthroughBindings } };
}
function restoreBindingsFormatter(child2, bindingsFn) {
  const sym = bindingsFn && findSymbol(child2, "pino.formatters");
  if (!bindingsFn || !sym) return false;
  const table = Reflect.get(child2, sym);
  return Reflect.set(child2, sym, { ...table, bindings: bindingsFn });
}
function buildRawChild(parent, spec, chindings) {
  const safeOptions = optionsForBuild(chindings, spec.options);
  return safeOptions ? parent.child(spec.bindings, safeOptions) : parent.child(spec.bindings);
}
function instantiateChild(spec, entry) {
  const parent = spec.resolveParent();
  const child2 = buildRawChild(parent, spec, entry.chindings);
  if (entry.chindings === false) entry.chindings = captureChindings(child2);
  if (entry.bindingsFormatter === false) entry.bindingsFormatter = captureBindingsFormatter(child2);
  restoreChindings(child2, entry.chindings);
  restoreBindingsFormatter(child2, entry.bindingsFormatter);
  if (entry.levelOverride !== false) child2.level = entry.levelOverride;
  return child2;
}
var UNALLOCATED = { runId: false, folder: false, logFile: false };
function makeRunTrace() {
  return { ...UNALLOCATED, isClosed: false };
}
function noteRunLogFile(trace, logFile) {
  if (logFile.length > 0 && trace.logFile === false) trace.logFile = logFile;
  return true;
}
function createScopeStore() {
  return Reflect.construct(AsyncLocalStorage, []);
}
var RUN_SCOPE = createScopeStore();
function currentRunScope() {
  return RUN_SCOPE.getStore() ?? false;
}
function makeScope(args) {
  const identity = { bank: args.bank, env: args.env, signal: args.signal ?? false };
  return { ...identity, phase: "init", stage: "PRE", trace: makeRunTrace() };
}
function openRunScope(args, fn) {
  const scope = makeScope(args);
  return RUN_SCOPE.run(scope, fn);
}
function currentAbortSignal() {
  const scope = currentRunScope();
  return scope ? scope.signal : false;
}
function isRunAborted() {
  const signal = currentAbortSignal();
  return signal !== false && signal.aborted;
}

// src/Scrapers/Pipeline/Types/Environment.ts
var TEMP_ROOT = os2.tmpdir();
function defaultRunsSegment() {
  const uid2 = typeof process.getuid === "function" ? process.getuid() : void 0;
  return uid2 === void 0 ? "israeli-bank-scrapers" : `israeli-bank-scrapers-${String(uid2)}`;
}
var DEFAULT_RUNS_SEGMENT = defaultRunsSegment();
var DEFAULT_RUNS_ROOT = path2.join(TEMP_ROOT, DEFAULT_RUNS_SEGMENT, "runs");
var didWarnPiiRedaction = false;
function readExecutionEnvironment(env) {
  return {
    forensicTrace: (env.FORENSIC_TRACE ?? "").trim().toLowerCase() === "true",
    runsRoot: env.RUNS_ROOT ?? DEFAULT_RUNS_ROOT,
    prettyLogs: (env.PRETTY_LOGS ?? "").trim().toLowerCase() === "true",
    logLevel: env.LOG_LEVEL ?? "info"
  };
}
function readPrivacyEnvironment(env) {
  return {
    windowBackfillOff: env.WINDOW_BACKFILL === "off",
    piiRedactionOff: env.PII_REDACTION === "off"
  };
}
function readMtlsEnvironment(env) {
  return {
    oneZeroMtlsCert: env.ONEZERO_MTLS_CERT ?? "",
    oneZeroMtlsKey: env.ONEZERO_MTLS_KEY ?? ""
  };
}
function warnPiiRedactionOff() {
  if (!didWarnPiiRedaction) {
    didWarnPiiRedaction = true;
    process.emitWarning(
      "PII_REDACTION=off: masking is disabled; pipeline logs and captures may contain business data and credentials."
    );
  }
  return true;
}
function readEnvironment(env = process.env) {
  const snapshot = {
    ...readExecutionEnvironment(env),
    ...readPrivacyEnvironment(env),
    ...readMtlsEnvironment(env)
  };
  if (snapshot.piiRedactionOff) warnPiiRedactionOff();
  return Object.freeze(snapshot);
}
var ENVIRONMENT = readEnvironment();
function activeEnvironment() {
  const scope = currentRunScope();
  return scope ? scope.env : ENVIRONMENT;
}

// src/Scrapers/Pipeline/Types/ErrorUtils.ts
function toErrorMessage(error) {
  if (error instanceof Error) return error.message;
  return error;
}
var UNREPRESENTABLE_ERROR = "[unrepresentable error value]";
function safeStringify(value) {
  try {
    return String(value);
  } catch {
    return UNREPRESENTABLE_ERROR;
  }
}
function isErrorLike(value) {
  if (value instanceof Error) return true;
  return Object.prototype.toString.call(value) === "[object Error]";
}
function toError(error) {
  if (isErrorLike(error)) return error;
  if (typeof error === "string") return new Error(error);
  return new Error(safeStringify(error));
}
var LOGGABLE_ERROR_NAMES = /* @__PURE__ */ new Set([
  "AbortError",
  "AggregateError",
  "EvalError",
  "RangeError",
  "ReferenceError",
  "ScraperError",
  "SyntaxError",
  "TimeoutError",
  "TypeError",
  "URIError",
  "WafBlockError"
]);
function readErrorName(error) {
  try {
    const name = toError(error).name;
    return typeof name === "string" ? name : "";
  } catch {
    return "";
  }
}
function errorNameOf(error) {
  const name = readErrorName(error);
  if (LOGGABLE_ERROR_NAMES.has(name)) return name;
  return "Error";
}
var CAUSE_CODE_PATTERN = /^[A-Z][A-Z0-9_]{2,40}$/;
function readField(value, field) {
  if (typeof value !== "object" || value === null) return "";
  return Reflect.get(value, field);
}
function errorCauseCodeOf(error) {
  try {
    const cause = readField(error, "cause");
    const code = readField(cause, "code");
    return typeof code === "string" && CAUSE_CODE_PATTERN.test(code) ? code : "";
  } catch {
    return "";
  }
}
var GROUP_WRITABLE = 16;
var WORLD_WRITABLE = 2;
var STICKY_BIT = 512;
var UID = typeof process.getuid === "function" ? process.getuid() : void 0;
function isSafeAncestor(stats) {
  if (!stats.isDirectory()) return false;
  const isOwnerTrusted = UID === void 0 || stats.uid === UID || stats.uid === 0;
  if (!isOwnerTrusted) return false;
  const isSticky = (stats.mode & STICKY_BIT) !== 0;
  if (isSticky) return true;
  if ((stats.mode & GROUP_WRITABLE) !== 0) return false;
  if ((stats.mode & WORLD_WRITABLE) !== 0) return false;
  return true;
}
function nearestExisting(target) {
  let probe = target;
  while (!fs.existsSync(probe)) {
    probe = path2.dirname(probe);
  }
  return probe;
}
function missingComponents(base, target) {
  const parts = [];
  let probe = target;
  while (probe !== base) {
    parts.push(probe);
    probe = path2.dirname(probe);
  }
  return parts.reverse();
}
function isAlreadyExists(error) {
  const code = error instanceof Error ? error.code : void 0;
  return code === "EEXIST";
}
function tightenComponentMode(component, stats) {
  if ((stats.mode & 63) !== 0) fs.chmodSync(component, 448);
  return true;
}
function assertComponentMode(component, stats) {
  if ((stats.mode & (GROUP_WRITABLE | WORLD_WRITABLE)) !== 0) {
    throw new ScraperError(`runs root component is group/world-writable: ${component}`);
  }
  return tightenComponentMode(component, stats);
}
function assertPrivateComponent(component) {
  const stats = fs.lstatSync(component);
  if (!stats.isDirectory()) {
    throw new ScraperError(`runs root component is not a directory: ${component}`);
  }
  if (UID !== void 0 && stats.uid !== UID) {
    throw new ScraperError(`runs root component is not owned by the current user: ${component}`);
  }
  return assertComponentMode(component, stats);
}
function assertSafeAncestor(component) {
  const stats = fs.lstatSync(component);
  if (!isSafeAncestor(stats)) {
    throw new ScraperError(`runs root ancestor is not safe: ${component}`);
  }
  return true;
}
function nextAncestor(component) {
  const parent = path2.dirname(component);
  return parent === component ? false : parent;
}
function assertSafeChain(target) {
  let probe = target;
  while (probe !== false) {
    assertSafeAncestor(probe);
    probe = nextAncestor(probe);
  }
  return true;
}
function rethrowUnlessExists(error) {
  if (!isAlreadyExists(error)) throw error;
  return true;
}
function makePrivateComponent(component) {
  try {
    fs.mkdirSync(component, { mode: 448 });
  } catch (error) {
    rethrowUnlessExists(error);
  }
  return assertPrivateComponent(component);
}
function canonicalTarget(root) {
  const target = path2.resolve(root);
  const base = nearestExisting(target);
  const realBase = fs.realpathSync(base);
  const relative2 = path2.relative(base, target);
  return relative2.length === 0 ? realBase : path2.join(realBase, relative2);
}
function provisionRoot(target) {
  const base = nearestExisting(target);
  assertSafeChain(base);
  const missing = missingComponents(base, target);
  missing.forEach(makePrivateComponent);
  return assertPrivateComponent(target);
}
function ensurePrivateRunRoot(root) {
  if (UID === void 0) return path2.resolve(root);
  const target = canonicalTarget(root);
  provisionRoot(target);
  return target;
}
var SecureRunRoot_default = ensurePrivateRunRoot;

// src/Scrapers/Pipeline/Types/TraceStampRetention.ts
var STAMP_RETENTION_MS = 6 * 60 * 60 * 1e3;
function evictExpired(store, cutoffMs) {
  const entries = store.entries();
  let next = entries.next();
  while (!next.done && next.value[1] < cutoffMs) {
    store.delete(next.value[0]);
    next = entries.next();
  }
  return true;
}
function applyRetention(store, stamp, slotMs) {
  store.set(stamp, slotMs);
  evictExpired(store, slotMs - STAMP_RETENTION_MS);
  return true;
}
var TraceStampRetention_default = applyRetention;

// src/Scrapers/Pipeline/Types/TraceStamp.ts
var CENTISECOND_MS = 10;
var lastStampSlotMs = 0;
var ISSUED_STAMPS = /* @__PURE__ */ new Map();
function pad2(n) {
  const s = String(n);
  return s.padStart(2, "0");
}
function stampDate(d) {
  const day = d.getDate();
  const month = d.getMonth() + 1;
  const year = d.getFullYear() % 1e4;
  const dd = pad2(day);
  const mm = pad2(month);
  const yyyy = pad2(year);
  return `${dd}-${mm}-${yyyy}`;
}
function clockHalf(d) {
  const hours = d.getHours();
  const minutes = d.getMinutes();
  const seconds = d.getSeconds();
  const hh = pad2(hours);
  const mi = pad2(minutes);
  const ss = pad2(seconds);
  return `${hh}${mi}${ss}`;
}
function stampCentiseconds(d) {
  const millis = d.getMilliseconds();
  const centiseconds = Math.floor(millis / 10);
  return pad2(centiseconds);
}
function formatRunStamp(d) {
  const clock = clockHalf(d);
  const centiseconds = stampCentiseconds(d);
  const stamp = `${stampDate(d)}_${clock}${centiseconds}`;
  return stamp;
}
function stampAtSlot(slotMs) {
  const slotDate = new Date(slotMs);
  return formatRunStamp(slotDate);
}
function firstUnusedSlot(slotMs) {
  let freeSlotMs = slotMs;
  let candidate = stampAtSlot(freeSlotMs);
  while (ISSUED_STAMPS.has(candidate)) {
    freeSlotMs += CENTISECOND_MS;
    candidate = stampAtSlot(freeSlotMs);
  }
  return freeSlotMs;
}
function claimUniqueStamp(slotMs) {
  const freeSlotMs = firstUnusedSlot(slotMs);
  const stamp = stampAtSlot(freeSlotMs);
  lastStampSlotMs = freeSlotMs;
  TraceStampRetention_default(ISSUED_STAMPS, stamp, freeSlotMs);
  return stamp;
}
function nextRunStamp(nowMs = Date.now()) {
  const nowSlotMs = Math.floor(nowMs / CENTISECOND_MS) * CENTISECOND_MS;
  const startSlotMs = Math.max(nowSlotMs, lastStampSlotMs + CENTISECOND_MS);
  return claimUniqueStamp(startSlotMs);
}

// src/Scrapers/Pipeline/Types/BankSlugs.ts
var KNOWN_BANK_SLUGS = new Set(
  Object.values(CompanyTypes).map((bank) => bank.toLowerCase())
);
function isKnownBankSlug(slug) {
  const normalised = slug.trim().toLowerCase();
  const isKnown = normalised.length > 0 && KNOWN_BANK_SLUGS.has(normalised);
  return isKnown;
}

// src/Scrapers/Pipeline/Types/TraceConfig.ts
var PIPELINE_LOG_FILE = "pipeline.log";
var PIPELINE_SEGMENT = "pipeline";
function traceOwner() {
  const scope = currentRunScope();
  return scope ? scope.trace : false;
}
function resolveBankSlug() {
  const scope = currentRunScope();
  if (!scope) return "";
  return scope.bank.trim().toLowerCase();
}
function isForensicTrace() {
  return activeEnvironment().forensicTrace;
}
function getActiveRunId() {
  const bank = resolveBankSlug();
  if (bank.length === 0) return "";
  const trace = traceOwner();
  if (trace === false) return "";
  if (trace.runId) return trace.runId;
  trace.runId = nextRunStamp();
  return trace.runId;
}
function runSeed() {
  const bank = resolveBankSlug();
  if (bank.length === 0) return false;
  const stamp = getActiveRunId();
  if (stamp.length === 0) return false;
  return { root: activeEnvironment().runsRoot, bank, stamp };
}
function makeRunFolder(seed) {
  const root = SecureRunRoot_default(seed.root);
  const folder = path2.join(root, PIPELINE_SEGMENT, seed.bank, seed.stamp);
  fs.mkdirSync(folder, { recursive: true, mode: 448 });
  return folder;
}
function getRunFolder() {
  const trace = traceOwner();
  if (trace === false || !isForensicTrace() || trace.isClosed) return "";
  if (trace.folder) return trace.folder;
  const seed = runSeed();
  if (seed === false) return "";
  trace.folder = makeRunFolder(seed);
  return trace.folder;
}
function getLogFile() {
  const root = getRunFolder();
  if (!root) return "";
  return path2.join(root, PIPELINE_LOG_FILE);
}
function closeActiveRunTrace() {
  const scope = currentRunScope();
  if (scope) scope.trace.isClosed = true;
  return true;
}
function tightenOrClose(fd) {
  if (process.platform === "win32") return true;
  try {
    fs.fchmodSync(fd, 384);
    return true;
  } catch (error) {
    fs.closeSync(fd);
    throw error;
  }
}

// src/Scrapers/Pipeline/Logging/FileLease.ts
function leaseFlags(stats) {
  return {
    dev: stats.dev,
    ino: stats.ino,
    targetBytes: stats.size,
    isFrozen: false,
    isClosing: false,
    isClosed: false
  };
}
function statOpenFd(fd) {
  try {
    const stats = fs.fstatSync(fd);
    const flags = leaseFlags(stats);
    return { fd, ...flags };
  } catch (error_) {
    fs.closeSync(fd);
    throw error_;
  }
}
function openRawLease(logFile) {
  const dir = path2.dirname(logFile);
  fs.mkdirSync(dir, { recursive: true, mode: 448 });
  const fd = fs.openSync(logFile, "a", 384);
  tightenOrClose(fd);
  return statOpenFd(fd);
}
function closeFileLeaseSync(lease) {
  if (!lease || lease.isClosing || lease.isClosed) return false;
  lease.isClosing = true;
  fs.closeSync(lease.fd);
  lease.isClosed = true;
  return true;
}
function makeLeaseStreamWriteHook(lease) {
  return (line) => {
    if (!lease.isFrozen) lease.targetBytes += Buffer.byteLength(line);
    return line;
  };
}
function buildLeaseWiredOptions(buildOptions2, lease) {
  const baseOptions = buildOptions2(lease.fd);
  const hooks = { streamWrite: makeLeaseStreamWriteHook(lease) };
  return { ...baseOptions, hooks };
}
var VALIDATION_SINK = {
  /**
   * Discard serialized validation output.
   * @returns Always true.
   */
  write: () => true
};
function createLeasedPino(options, lease) {
  const checkOptions = { ...options };
  delete checkOptions.transport;
  pino(checkOptions, VALIDATION_SINK);
  const logger = pino(options);
  return { logger, lease };
}
function degradeLeasedLogger(lease, cfg) {
  const fallback = buildLeaseWiredOptions(cfg.buildFallbackOptions, lease);
  try {
    return createLeasedPino(fallback, lease);
  } catch (error_) {
    closeFileLeaseSync(lease);
    const error = toError(error_);
    return { logger: cfg.buildSilentFallback(error), lease: false };
  }
}
function buildPinoWithLease(lease, cfg) {
  const preferred = buildLeaseWiredOptions(cfg.buildPreferredOptions, lease);
  try {
    return createLeasedPino(preferred, lease);
  } catch (error_) {
    const error = toError(error_);
    cfg.onTransportFailure(error);
    return degradeLeasedLogger(lease, cfg);
  }
}
function fallbackFromOpenFailure(lease, rawError, cfg) {
  closeFileLeaseSync(lease);
  cfg.onTransportFailure(rawError);
  return { logger: cfg.buildSilentFallback(rawError), lease: false };
}
function instantiateLeasedFileLogger(cfg) {
  let lease = false;
  try {
    lease = openRawLease(cfg.logFile);
    return buildPinoWithLease(lease, cfg);
  } catch (error_) {
    const error = toError(error_);
    return fallbackFromOpenFailure(lease, error, cfg);
  }
}
function awaitLeaseFlush(wait) {
  const { lease } = wait;
  if (!lease || lease.isClosed) return wait.onSettled();
  fs.fstat(lease.fd, (statErr, stats) => {
    if (statErr) return wait.onSettled(statErr.message);
    return stats.size >= lease.targetBytes ? wait.onSettled() : retryLeaseFlush(wait);
  });
  return true;
}
function retryLeaseFlush(wait) {
  const timer = globalThis.setTimeout(() => awaitLeaseFlush(wait), wait.pollMs);
  const unref = typeof timer === "object" ? timer.unref : void 0;
  if (typeof unref === "function") unref.call(timer);
  return true;
}
function leaseFdStillRefersToLog(lease) {
  try {
    const stats = fs.fstatSync(lease.fd);
    return stats.dev === lease.dev && stats.ino === lease.ino;
  } catch {
    return false;
  }
}
function settleClosedLease(lease) {
  lease.isClosed = true;
  return false;
}
function markLeaseClosedByWorker(lease) {
  if (lease) lease.isClosed = true;
  return false;
}
function makeLeaseCloseCallback(lease, onCloseError) {
  return (err) => {
    lease.isClosed = true;
    return err ? onCloseError(err.message) : true;
  };
}
function scheduleLeaseClose(lease, onCloseError, close2) {
  lease.isClosing = true;
  const onClosed = makeLeaseCloseCallback(lease, onCloseError);
  close2(lease.fd, onClosed);
  return true;
}
function closeFileLeaseAsync(lease, onCloseError, close2 = fs.close) {
  if (!lease || lease.isClosing || lease.isClosed) return false;
  if (!leaseFdStillRefersToLog(lease)) return settleClosedLease(lease);
  return scheduleLeaseClose(lease, onCloseError, close2);
}

// src/Scrapers/Pipeline/Logging/RetireWarnings.ts
var RETIRED_DRAIN_FAILED = "superseded log transport failed while draining:";
var STALE_WORKER_MESSAGES = /* @__PURE__ */ new Set(["the worker is ending", "the worker has exited"]);
var WORKER_TERMINATED_MESSAGE = "the worker thread exited";
function emitRetiredDrainWarning(reason) {
  process.emitWarning(`${RETIRED_DRAIN_FAILED} ${reason}`);
  return true;
}
function handleTerminateRejection(rawError) {
  return emitRetiredDrainWarning(toError(rawError).message);
}
function makeRetiredErrorListener(state) {
  return (rawError) => {
    const error = toError(rawError);
    if (STALE_WORKER_MESSAGES.has(error.message)) return false;
    if (state.isTerminating && error.message === WORKER_TERMINATED_MESSAGE) return false;
    state.hasWorkerFailed = true;
    return emitRetiredDrainWarning(error.message);
  };
}

// src/Scrapers/Pipeline/Logging/RetireWorkerEnd.ts
var WRITE_INDEX = 4;
var READ_INDEX = 8;
var END_MARKER = -1;
var IMPL_SYMBOL = "kImpl";
function findImplSymbol(stream) {
  const symbols = Object.getOwnPropertySymbols(stream);
  return symbols.find((symbol) => symbol.description === IMPL_SYMBOL) ?? false;
}
function isWorkerEndState(impl) {
  if (!impl) return false;
  const hasState = impl.state instanceof Int32Array && impl.state.length > READ_INDEX;
  const hasFlags = typeof impl.flushing === "boolean" && typeof impl.ending === "boolean";
  return hasState && hasFlags && typeof impl.buf === "string";
}
function readWorkerEndState(stream) {
  const symbol = findImplSymbol(stream);
  if (!symbol) return false;
  const impl = Reflect.get(stream, symbol);
  return isWorkerEndState(impl) ? impl : false;
}
function isRingBufferConsumed(impl) {
  const readIndex = Atomics.load(impl.state, READ_INDEX);
  return readIndex === Atomics.load(impl.state, WRITE_INDEX);
}
function storeEndMarker(impl) {
  impl.ending = true;
  Atomics.store(impl.state, WRITE_INDEX, END_MARKER);
  Atomics.notify(impl.state, WRITE_INDEX);
  return true;
}
function requestWorkerEnd(stream) {
  const impl = readWorkerEndState(stream);
  if (!impl) return "unsupported";
  if (impl.flushing || impl.buf.length > 0) return "busy";
  if (!isRingBufferConsumed(impl)) return "busy";
  storeEndMarker(impl);
  return "ended";
}
var RetireWorkerEnd_default = requestWorkerEnd;

// src/Scrapers/Pipeline/Logging/RetireTransport.ts
var RETIRE_POLL_MS = 5;
var RETIRED_FLUSH_TIMEOUT_MS = 5e3;
function releaseLease(ctx) {
  const { isWorkerEnded, hasWorkerFailed } = ctx.state;
  if (isWorkerEnded && !hasWorkerFailed) return markLeaseClosedByWorker(ctx.lease);
  return closeFileLeaseAsync(ctx.lease, emitRetiredDrainWarning);
}
function terminateStreamWorker(ctx) {
  const release2 = () => releaseLease(ctx);
  if (ctx.stream.closed) return release2();
  ctx.state.isTerminating = true;
  ctx.stream.unref?.();
  const termination = ctx.stream.worker?.terminate();
  if (!termination) return release2();
  termination.catch(handleTerminateRejection).finally(release2);
  return true;
}
function finalizeStreamRetirement(ctx, failureReason2) {
  if (ctx.state.isSettled) return false;
  ctx.state.isSettled = true;
  if (ctx.state.timer !== void 0) globalThis.clearTimeout(ctx.state.timer);
  if (failureReason2) emitRetiredDrainWarning(failureReason2);
  return terminateStreamWorker(ctx);
}
function awaitLeaseDrain(ctx) {
  const wait = {
    lease: ctx.lease,
    pollMs: RETIRE_POLL_MS,
    onSettled: makeRetireSettled(ctx)
  };
  return awaitLeaseFlush(wait);
}
function makeRetireSettled(ctx) {
  return (reason) => finalizeStreamRetirement(ctx, reason);
}
function makeFallbackFlushCallback(ctx) {
  return (flushError) => flushError ? finalizeStreamRetirement(ctx, toError(flushError).message) : awaitLeaseDrain(ctx);
}
function awaitFlushFallback(ctx) {
  if (typeof ctx.stream.flush !== "function") return awaitLeaseDrain(ctx);
  const onFlushed = makeFallbackFlushCallback(ctx);
  ctx.stream.flush(onFlushed);
  return true;
}
function retryGracefulEnd(ctx) {
  const timer = globalThis.setTimeout(() => beginGracefulEnd(ctx), RETIRE_POLL_MS);
  const unref = typeof timer === "object" ? timer.unref : void 0;
  if (typeof unref === "function") unref.call(timer);
  return true;
}
function finalizeGracefulEnd(ctx) {
  if (ctx.state.isSettled) return false;
  ctx.state.isWorkerEnded = true;
  return finalizeStreamRetirement(ctx);
}
function beginGracefulEnd(ctx) {
  if (ctx.state.isSettled) return false;
  const outcome = RetireWorkerEnd_default(ctx.stream);
  if (outcome === "busy") return retryGracefulEnd(ctx);
  if (outcome === "unsupported") return awaitFlushFallback(ctx);
  ctx.stream.once?.("close", () => finalizeGracefulEnd(ctx));
  return true;
}
function beginAsyncStreamDrain(ctx) {
  if (ctx.state.isSettled || ctx.stream.closed || ctx.stream.destroyed) {
    return finalizeStreamRetirement(ctx);
  }
  return beginGracefulEnd(ctx);
}
function armRetirementWatchdog(ctx, timeoutMs) {
  const onTimeout = () => finalizeStreamRetirement(ctx, "worker drain timed out");
  const timer = globalThis.setTimeout(onTimeout, timeoutMs);
  const unref = typeof timer === "object" ? timer.unref : void 0;
  if (typeof unref === "function") unref.call(timer);
  return timer;
}
function createRetirementCtx(stream, lease) {
  if (lease) lease.isFrozen = true;
  const ctx = { stream, lease, state: { isSettled: false, isTerminating: false } };
  const errorListener = makeRetiredErrorListener(ctx.state);
  stream.on?.("error", errorListener);
  return ctx;
}
function scheduleStreamClose(stream, timeoutMs = RETIRED_FLUSH_TIMEOUT_MS, lease = false) {
  const ctx = createRetirementCtx(stream, lease);
  ctx.state.timer = armRetirementWatchdog(ctx, timeoutMs);
  setImmediate(() => beginAsyncStreamDrain(ctx)).unref();
  return true;
}
function extractRetirableStream(previous) {
  if (!previous) return false;
  previous.flush();
  const candidate = Reflect.get(previous, pino.symbols.streamSym);
  if (!candidate || typeof candidate.fd === "number") return false;
  return typeof candidate.worker?.terminate === "function" ? candidate : false;
}
function retireSupersededLogger(previous, lease, timeoutMs = RETIRED_FLUSH_TIMEOUT_MS) {
  const stream = extractRetirableStream(previous);
  if (stream) return scheduleStreamClose(stream, timeoutMs, lease);
  closeFileLeaseAsync(lease, emitRetiredDrainWarning);
  return false;
}

// src/Scrapers/Pipeline/Logging/LoggerSlots.ts
var SLOTS = /* @__PURE__ */ new Map();
var ambientFile = false;
var sequence = 0;
function retireSlot(logFile) {
  const slot = SLOTS.get(logFile);
  if (!slot) return false;
  SLOTS.delete(logFile);
  retireSupersededLogger(slot.logger, slot.lease);
  return true;
}
function noteAmbient(logFile) {
  const previous = ambientFile;
  ambientFile = logFile;
  if (previous !== false && previous !== logFile && previous !== "") retireSlot(previous);
  return true;
}
function openSlot(request) {
  const built = request.build(request.logFile);
  const key = request.slotKey ?? request.logFile;
  sequence += 1;
  const slot = { logger: built.logger, lease: built.lease, generation: sequence };
  SLOTS.set(key, slot);
  return slot;
}
function slotFor(request) {
  const key = request.slotKey ?? request.logFile;
  const slot = SLOTS.get(key) ?? openSlot(request);
  if (!request.isScoped) noteAmbient(request.logFile);
  return slot;
}
function generationFor(logFile) {
  return SLOTS.get(logFile)?.generation ?? sequence;
}
function retireRunSlot(logFile) {
  return logFile !== false && logFile.length > 0 && retireSlot(logFile);
}

// src/Scrapers/Pipeline/Types/DebugConfig.ts
var SENSITIVE_PATHS = [
  // Credentials
  "password",
  "credentials.password",
  "token",
  "auth.token",
  "auth.calConnectToken",
  "secret",
  "otp",
  "otpCode",
  "id",
  "credentials.id",
  "card6Digits",
  "credentials.card6Digits",
  "credentials.num",
  "authorization",
  // Credential keys logged at the top level, including the canonical
  // user code, the legacy Yahav alias and the national ID.
  "userCode",
  "username",
  "nationalID",
  "num",
  "otpCodeRetriever",
  // Every credential key, including one added later, is default-deny inside
  // the credential bag; the path tail still selects the per-category hint.
  "credentials.*",
  // Internal card GUIDs (WL_SENSITIVE_KEYS that appear in top-level log objects)
  "cardUniqueId",
  "cardUniqueID",
  "bankAccountUniqueID",
  "bankAccountUniqueId",
  "accountId",
  "CardId",
  "queryIdentifier",
  // Account number (last-4 shown via censor, full number hidden)
  "accountNumber",
  // Monetary amounts (sign-only via censor)
  "balance",
  "chargedAmount",
  "originalAmount",
  "eventAmount",
  // Names — redacted to '<name:N>' length tag
  "firstName",
  "lastName",
  "fullName",
  "customerName",
  "name",
  // Israeli national ID
  "israeliId",
  "MisparZihuy",
  // Phone numbers — redacted to '***<last4>'
  "phone",
  "phoneNumber",
  "mobile",
  "email",
  // Transaction merchant / description — redacted to '<merchant:N>'
  "description",
  "merchant",
  "payee",
  // Carry slots hold live session material: tokens, device seeds, keys and
  // derived identifiers. A wildcard keeps every current and future slot
  // default-deny even when a new bank adds one.
  "carry.*",
  // Static config literals (app ids, signing keys, salts).
  "secrets.*",
  // Long-term auth context (otpLongTermToken + assertion ids) — fully redacted.
  // `longTermToken` is the onAuthFlowComplete payload key and
  // `persistentOtpToken` is the public result field; the same durable
  // credential travels under all three names, and pino's redact.paths is an
  // exact-name match, so every alias has to be listed (issue #576).
  "otpLongTermToken",
  "longTermToken",
  "persistentOtpToken",
  // Hapoalim device identity: the per-user seed is a long-lived credential
  // inside `otpLongTermToken`; the signature is the raw `mfp` payload.
  "deviceSeed",
  "credentials.deviceSeed",
  "deviceSignature",
  "credentials.deviceSignature",
  "mfp",
  "credentials.mfp",
  "idToken",
  "otpToken",
  "accessToken",
  "ecPrivateKeyPkcs8Base64",
  "*.accessToken",
  "*.ecPrivateKeyPkcs8Base64",
  "smsAssertionId",
  "pwdAssertionId",
  "otpContext",
  "deviceToken",
  "sessionId",
  "deviceId",
  "challenge",
  "Sisma",
  // Durable device-auth options: the opaque state embeds a bearer token and a
  // device private key, so both option names are redacted wherever they land.
  "persistentAuthState",
  "onPersistentAuthStateUpdate",
  // Cookies / session tokens
  "cookie",
  "cookies",
  "setCookie",
  // Request and answer headers, at the top level or under a record. Banks
  // put session ids and custom auth headers in both shapes.
  "headers.*",
  "*.headers.*",
  '["set-cookie"]'
];
var DebugConfig_default = SENSITIVE_PATHS;

// src/Scrapers/Pipeline/Types/PiiRedactor/Types.ts
var REDACTED_HINT = "[REDACTED]";
var OTP_HINT = "[OTP]";
var REDACTION_ERROR_HINT = "[REDACTION_ERROR]";
var AMOUNT_NEGATIVE_HINT = "-***";
var AMOUNT_POSITIVE_HINT = "+***";
function isPiiRedactionDisabled() {
  return activeEnvironment().piiRedactionOff;
}

// src/Scrapers/Pipeline/Types/PiiRedactor/Account.ts
var MIN_HINT_LEN = 4;
function lastSeparatorIndex(value) {
  const dash = value.lastIndexOf("-");
  const slash = value.lastIndexOf("/");
  const space = value.lastIndexOf(" ");
  return Math.max(dash, slash, space);
}
function terminalSegment(value) {
  const sep = lastSeparatorIndex(value);
  if (sep === -1) return value;
  return value.slice(sep + 1);
}
function redact(value) {
  if (isPiiRedactionDisabled()) return value;
  if (value.length === 0) return "";
  const tail = terminalSegment(value);
  if (tail.length <= MIN_HINT_LEN) return REDACTED_HINT;
  return `***${tail.slice(-4)}`;
}

// src/Scrapers/Pipeline/Types/PiiRedactor/Amount.ts
function coerceToNumber(value) {
  if (typeof value === "number") return value;
  return Number(value);
}
function redact2(value) {
  if (isPiiRedactionDisabled()) return String(value);
  if (typeof value === "string" && value.trim().length === 0) {
    return REDACTED_HINT;
  }
  const num = coerceToNumber(value);
  if (Number.isNaN(num)) return REDACTED_HINT;
  if (num < 0) return AMOUNT_NEGATIVE_HINT;
  return AMOUNT_POSITIVE_HINT;
}

// src/Scrapers/Pipeline/Types/PiiRedactor/AuthCredentials.ts
var OTP_VALUE_RE = /^\d{4,8}$/;
function redactOpaqueSecret(value) {
  if (isPiiRedactionDisabled()) return value;
  if (value.length === 0) return "";
  return REDACTED_HINT;
}
function redactToken(value) {
  return redactOpaqueSecret(value);
}
function redactOtp(value) {
  if (isPiiRedactionDisabled()) return value;
  if (value.length === 0) return "";
  if (!OTP_VALUE_RE.test(value)) return REDACTED_HINT;
  return OTP_HINT;
}
function redactCookie(value) {
  return redactOpaqueSecret(value);
}

// src/Scrapers/Pipeline/Types/PiiRedactor/Card.ts
var MIN_HINT_LEN2 = 4;
function redact3(value) {
  if (isPiiRedactionDisabled()) return value;
  if (value.length === 0) return "";
  if (value.length < MIN_HINT_LEN2) return REDACTED_HINT;
  return `****${value.slice(-4)}`;
}

// src/Scrapers/Pipeline/Types/PiiRedactor/CommonHelpers.ts
function buildSegmenter() {
  return Reflect.construct(Intl.Segmenter, ["und", { granularity: "grapheme" }]);
}
function graphemeCount(input) {
  if (input.length === 0) return 0;
  const segmenter = buildSegmenter();
  const segments = segmenter.segment(input);
  return Array.from(segments).length;
}

// src/Scrapers/Pipeline/Types/PiiRedactor/ErrorLog.ts
var SENSITIVE_SCRAPER_ENUMS = /* @__PURE__ */ new Set([
  ErrorTypes_default.InvalidPassword,
  ErrorTypes_default.ChangePassword
]);
function redactErrorMessage(value) {
  if (value.length === 0) return "<msg:0>";
  const length = graphemeCount(value);
  return `<msg:${String(length)}>`;
}
function redactSensitiveEnum(value) {
  if (value.length === 0) return value;
  if (SENSITIVE_SCRAPER_ENUMS.has(value)) return "<REDACTED_ENUM>";
  return value;
}

// src/Scrapers/Pipeline/Types/PiiRedactor/IsraeliId.ts
var ISRAELI_ID_LEN = 9;
var NON_DIGIT_RE = /\D/g;
function redact4(value) {
  if (isPiiRedactionDisabled()) return value;
  if (value.length === 0) return "";
  const digits = value.replaceAll(NON_DIGIT_RE, "");
  if (digits.length !== ISRAELI_ID_LEN) return REDACTED_HINT;
  return `***${digits.slice(-4)}`;
}

// src/Scrapers/Pipeline/Types/PiiRedactor/Merchant.ts
function redact5(value) {
  if (isPiiRedactionDisabled()) return value;
  if (value.length === 0) return "";
  const n = graphemeCount(value);
  return `<merchant:${String(n)}>`;
}

// src/Scrapers/Pipeline/Types/PiiRedactor/Name.ts
function redact6(value) {
  if (isPiiRedactionDisabled()) return value;
  if (value.length === 0) return "";
  const n = graphemeCount(value);
  return `<name:${String(n)}>`;
}

// src/Scrapers/Pipeline/Types/PiiRedactor/Phone.ts
var MIN_HINT_LEN3 = 4;
var NON_DIGIT_RE2 = /\D/g;
function redact7(value) {
  if (isPiiRedactionDisabled()) return value;
  if (value.length === 0) return "";
  const digits = value.replaceAll(NON_DIGIT_RE2, "");
  if (digits.length < MIN_HINT_LEN3) return REDACTED_HINT;
  return `***${digits.slice(-4)}`;
}

// src/Scrapers/Pipeline/Types/PiiRedactor/RoutingBankKeys.ts
var BANK_PATH_TAIL_TO_CATEGORY = {
  Number: "account",
  AccountNumber: "account",
  SnifAndNumber: "account",
  SnifAndNumber400: "account",
  NegdiCheshbon: "account",
  /** Permission names embed the account number (`AC_<account>_…`). */
  Role: "account",
  /** Balance reply echoes its request, account number included. */
  ret_input: "account",
  Name: "name",
  Details: "name",
  AccountName: "name",
  BankerName: "name",
  NegdiShem: "name",
  Teur: "merchant",
  MC02TnuaTeurEZ: "merchant",
  Yitra: "amount",
  YitraLeloChekim: "amount",
  YitraAdkanit: "amount",
  YitraAdkanitLeloChekim: "amount",
  YitraPahak: "amount",
  Remain: "amount",
  Ashrai: "amount",
  MC02SchumEZ: "amount",
  MC02YitraEZ: "amount",
  MC04Schum1EZ: "amount",
  MC04Schum2EZ: "amount",
  MC04Schum3EZ: "amount",
  itra: "amount",
  itraLelo_shekim: "amount",
  misgeret: "amount",
  misgeret_kolel: "amount",
  misgeret_zmani: "amount",
  schum1: "amount",
  schum2: "amount",
  schum3: "amount",
  UserId: "token",
  anonymousID: "token",
  ClientGWIdentifier: "token",
  actionGUID: "token",
  /** Transaction reference numbers, opaque IDs like the ones above. */
  MC02AsmEZ: "token",
  MC02AsmahtaMekoritEZ: "token"
};
var RoutingBankKeys_default = BANK_PATH_TAIL_TO_CATEGORY;

// src/Scrapers/Pipeline/Types/PiiRedactor/Routing.ts
var PATH_TAIL_TO_CATEGORY = {
  accountNumber: "account",
  accountId: "account",
  bankAccountNum: "account",
  iorId: "account",
  cardSuffix: "card",
  last4Digits: "card",
  cardUniqueId: "card",
  cardUniqueID: "card",
  CardId: "card",
  card6Digits: "card",
  num: "account",
  MisparZihuy: "israeliId",
  israeliId: "israeliId",
  phoneNumber: "phone",
  phone: "phone",
  mobile: "phone",
  email: "token",
  firstName: "name",
  lastName: "name",
  customerName: "name",
  fullName: "name",
  username: "name",
  userName: "name",
  UserName: "name",
  Username: "name",
  description: "merchant",
  merchant: "merchant",
  payee: "merchant",
  balance: "amount",
  chargedAmount: "amount",
  originalAmount: "amount",
  eventAmount: "amount",
  bearer: "token",
  authorization: "token",
  Authorization: "token",
  token: "token",
  csrfTkn: "token",
  TokenId: "token",
  Signature: "token",
  idToken: "token",
  otpToken: "token",
  otpLongTermToken: "token",
  deviceSeed: "token",
  deviceSignature: "token",
  mfp: "token",
  ipAddress: "token",
  smsAssertionId: "token",
  otpContext: "token",
  deviceToken: "token",
  sessionId: "token",
  deviceId: "token",
  pwdAssertionId: "token",
  challenge: "token",
  password: "token",
  secret: "token",
  Sisma: "token",
  bankAccountUniqueID: "token",
  bankAccountUniqueId: "token",
  queryIdentifier: "token",
  cookies: "cookie",
  cookie: "cookie",
  setCookie: "cookie",
  otpCode: "otp",
  ...RoutingBankKeys_default
};
var TOKEN_SUFFIXES = ["token", "bearer", "cookie", "secret"];
var NAME_SUFFIXES = ["firstname", "lastname", "fullname", "customername"];
function isTokenSuffix(key) {
  const lower = key.toLowerCase();
  return TOKEN_SUFFIXES.some((s) => lower.endsWith(s));
}
function isNameSuffix(key) {
  const lower = key.toLowerCase();
  return NAME_SUFFIXES.some((s) => lower.endsWith(s));
}
function classifyKey(key) {
  const direct = PATH_TAIL_TO_CATEGORY[key];
  if (direct !== void 0) return direct;
  if (isTokenSuffix(key)) return "token";
  if (isNameSuffix(key)) return "name";
  return "unknown";
}

// src/Scrapers/Pipeline/Types/PiiRedactor/Dispatch.ts
var STRING_STRATEGIES = {
  account: redact,
  card: redact3,
  israeliId: redact4,
  phone: redact7,
  name: redact6,
  merchant: redact5,
  token: redactToken,
  otp: redactOtp,
  cookie: redactCookie
};
function toStringValue(value) {
  if (typeof value === "string") return value;
  return String(value);
}
function toAmountValue(value) {
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return String(value);
  return value;
}
function dispatchStrategy(args) {
  if (args.category === "amount") {
    const amountInput = toAmountValue(args.value);
    return redact2(amountInput);
  }
  const strategy = STRING_STRATEGIES[args.category];
  if (strategy === void 0) return REDACTED_HINT;
  const stringInput = toStringValue(args.value);
  return strategy(stringInput);
}
function censorTail(value, tail) {
  try {
    return dispatchStrategy({ value, category: classifyKey(tail) });
  } catch {
    return REDACTION_ERROR_HINT;
  }
}
function createCensorFn() {
  return (value, path5) => {
    if (path5.length === 0) return REDACTED_HINT;
    const tail = path5.at(-1);
    if (tail === void 0 || tail.length === 0) return REDACTED_HINT;
    return censorTail(value, tail);
  };
}

// src/Scrapers/Pipeline/Types/PiiRedactor/Url.ts
var PII_QUERY_KEYS = /* @__PURE__ */ new Set([
  "accountId",
  "accountNumber",
  "cardId",
  "cardNumber",
  "cardUniqueId",
  "token",
  "authorization",
  "phoneNumber",
  "firstName",
  "lastName",
  "email",
  "customerId",
  "userId"
]);
var PATH_SEGMENT_DIGIT_THRESHOLD = 4;
var URL_PARSE_SENTINEL = Reflect.construct(URL, ["https://invalid.local/"]);
function tryParseUrl(input) {
  try {
    const url = Reflect.construct(URL, [input]);
    return { ok: true, url };
  } catch {
    return { ok: false, url: URL_PARSE_SENTINEL };
  }
}
function redactQueryKey(parsed, key, censor) {
  const value = parsed.searchParams.get(key) ?? "";
  const censored = censor(value, [key]);
  parsed.searchParams.set(key, censored);
  return true;
}
function listPiiQueryKeys(parsed) {
  const allKeys = [...parsed.searchParams.keys()];
  return allKeys.filter((k) => PII_QUERY_KEYS.has(k));
}
function redactUrl(url) {
  if (isPiiRedactionDisabled()) return url;
  if (url.length === 0) return "";
  const parse4 = tryParseUrl(url);
  if (!parse4.ok) return url;
  const censor = createCensorFn();
  const piiKeys = listPiiQueryKeys(parse4.url);
  for (const key of piiKeys) redactQueryKey(parse4.url, key, censor);
  return parse4.url.toString();
}
var PATH_ID_SEPARATOR_RE = /-/g;
var ID_DIGIT_RUN_RE = new RegExp(String.raw`\d{${PATH_SEGMENT_DIGIT_THRESHOLD},}`);
function isLikelyIdSegment(segment) {
  const normalized = segment.replaceAll(PATH_ID_SEPARATOR_RE, "");
  if (normalized.length < PATH_SEGMENT_DIGIT_THRESHOLD) return false;
  return ID_DIGIT_RUN_RE.test(normalized);
}
function maskPathSegmentIfId(seg) {
  if (!isLikelyIdSegment(seg)) return seg;
  const normalized = seg.replaceAll(PATH_ID_SEPARATOR_RE, "");
  return redact(normalized);
}
function redactUrlFull(url) {
  if (isPiiRedactionDisabled()) return url;
  const queryRedacted = redactUrl(url);
  const parse4 = tryParseUrl(queryRedacted);
  if (!parse4.ok) return queryRedacted;
  const segments = parse4.url.pathname.split("/");
  const masked = segments.map(maskPathSegmentIfId);
  parse4.url.pathname = masked.join("/");
  return parse4.url.toString();
}

// src/Scrapers/Pipeline/Types/ActiveState.ts
var activePhase = "init";
var activeStage = "PRE";
function getActivePhase() {
  const scope = currentRunScope();
  if (scope) return scope.phase;
  return activePhase;
}
function setActivePhase(name) {
  const scope = currentRunScope();
  if (scope) scope.phase = name;
  else activePhase = name;
  return true;
}
function getActiveStage() {
  const scope = currentRunScope();
  if (scope) return scope.stage;
  return activeStage;
}
function setActiveStage(name) {
  const scope = currentRunScope();
  if (scope) scope.stage = name;
  else activeStage = name;
  return true;
}

// src/Scrapers/Pipeline/Logging/BankContext.ts
function bankField() {
  const scope = currentRunScope();
  return scope ? { bank: scope.bank } : {};
}
function getBankMixin() {
  const runId = getActiveRunId();
  const fields = { ...bankField() };
  fields.phase = getActivePhase();
  fields.stage = getActiveStage();
  if (runId.length > 0) fields.runId = runId;
  return fields;
}
function isEnvironment(setup) {
  return "forensicTrace" in setup && "runsRoot" in setup;
}
function isScopeSetup(setup) {
  return !isEnvironment(setup);
}
function resolveSetup(setup) {
  if (isScopeSetup(setup)) return { env: setup.env ?? ENVIRONMENT, signal: setup.signal ?? false };
  return { env: setup, signal: false };
}
function runWithBankContext(bank, fn, setup = ENVIRONMENT) {
  const resolved = resolveSetup(setup);
  return openRunScope({ bank, env: resolved.env, signal: resolved.signal }, fn);
}

// src/Scrapers/Pipeline/Logging/RootLoggerOptions.ts
var PRETTY_TRANSPORT = { target: "pino-pretty", options: { colorize: true } };
var CENSOR = createCensorFn();
function buildFileTransport(destination) {
  return { target: "pino/file", options: { destination } };
}
function buildDualTransport(destination) {
  return {
    targets: [
      { ...PRETTY_TRANSPORT, level: "trace" },
      { target: "pino/file", options: { destination }, level: "trace" }
    ]
  };
}
function buildTransport(logFile, env = activeEnvironment()) {
  const isPretty = env.prettyLogs;
  if (!isPretty && true) return false;
  return PRETTY_TRANSPORT;
}
function buildRedact() {
  return { paths: DebugConfig_default, censor: CENSOR };
}
function buildCommonOptions() {
  return { redact: buildRedact(), mixin: getBankMixin };
}
function buildSilentOptions() {
  return { level: "silent", ...buildCommonOptions() };
}
function buildActiveOptions(transport, env = activeEnvironment()) {
  return { level: env.logLevel, transport, ...buildCommonOptions() };
}
function buildPinoOptions(transport, env = activeEnvironment()) {
  return transport === false ? buildSilentOptions() : buildActiveOptions(transport, env);
}
function optionsWithoutPretty(logFile, env = activeEnvironment()) {
  return buildSilentOptions();
}
function buildFdOptions(fd, isDual) {
  const transport = isDual ? buildDualTransport(fd) : buildFileTransport(fd);
  return buildActiveOptions(transport);
}
function buildPreferredFd(fd) {
  const isPretty = activeEnvironment().prettyLogs;
  return buildFdOptions(fd, isPretty);
}

// src/Scrapers/Pipeline/Logging/RootLogger.ts
var PRETTY_LOGS_ENV = "PRETTY_LOGS";
var PRETTY_UNAVAILABLE = `${PRETTY_LOGS_ENV} was requested but the transport could not be built; continuing without it:`;
var TRANSPORT_UNAVAILABLE = "log transport could not be built; continuing without it:";
var FALLBACK_UNAVAILABLE = "degraded log transport could not be built either; going silent:";
function warnTransportFailure(error, logFile, env = activeEnvironment()) {
  const isPrettyOnly = env.prettyLogs && !logFile;
  const reason = isPrettyOnly ? PRETTY_UNAVAILABLE : TRANSPORT_UNAVAILABLE;
  process.emitWarning(`${reason} ${error.message}`);
  return true;
}
function silentLogger(error) {
  process.emitWarning(`${FALLBACK_UNAVAILABLE} ${error.message}`);
  const silent = buildSilentOptions();
  return pino(silent);
}
function tryPino(options) {
  try {
    return pino(options);
  } catch (error_) {
    return toError(error_);
  }
}
function degradeLogger(logFile, env) {
  const options = optionsWithoutPretty(logFile, env);
  const built = tryPino(options);
  return isErrorLike(built) ? silentLogger(built) : built;
}
function instantiateLogger(logFile, options, env = activeEnvironment()) {
  const built = tryPino(options);
  if (!isErrorLike(built)) return built;
  warnTransportFailure(built, logFile, env);
  return degradeLogger(logFile, env);
}
function buildFallbackFd(fd) {
  return buildFdOptions(fd, false);
}
function buildTerminalInstance() {
  const transport = buildTransport();
  const options = buildPinoOptions(transport);
  return { logger: instantiateLogger("", options), lease: false };
}
function buildRootInstance(logFile) {
  if (!logFile) return buildTerminalInstance();
  return instantiateLeasedFileLogger({
    logFile,
    buildPreferredOptions: buildPreferredFd,
    buildFallbackOptions: buildFallbackFd,
    /**
     * Emit the transport degradation warning for `logFile`.
     * @param error - Underlying open or transport construction failure.
     * @returns Always true.
     */
    onTransportFailure: (error) => warnTransportFailure(error, logFile),
    buildSilentFallback: silentLogger
  });
}
function getRootLogger() {
  const logFile = getLogFile();
  const scope = currentRunScope();
  if (scope) noteRunLogFile(scope.trace, logFile);
  const slotKey = terminalSlotKey(logFile);
  const slot = slotFor({ logFile, slotKey, isScoped: scope !== false, build: buildRootInstance });
  return slot.logger;
}
function terminalSlotKey(logFile) {
  if (logFile.length > 0) return logFile;
  const env = activeEnvironment();
  return `terminal|${String(env.prettyLogs)}|${env.logLevel}`;
}
function getRootLoggerGeneration() {
  const logFile = getLogFile();
  const slotKey = terminalSlotKey(logFile);
  return generationFor(slotKey);
}
function retireRunLogger() {
  const scope = currentRunScope();
  closeActiveRunTrace();
  const logFile = scope === false ? false : scope.trace.logFile;
  return retireRunSlot(logFile);
}

// src/Scrapers/Pipeline/Logging/ChildLoggerProxy.ts
function resolveChild(spec, entry) {
  getRootLogger();
  const generation = getRootLoggerGeneration();
  if (entry.resolved && entry.generation === generation) return entry.resolved;
  entry.resolved = instantiateChild(spec, entry);
  entry.generation = generation;
  return entry.resolved;
}
function makeResolvedEntry(initial) {
  return {
    resolved: initial,
    generation: getRootLoggerGeneration(),
    chindings: captureChindings(initial),
    bindingsFormatter: captureBindingsFormatter(initial),
    levelOverride: false
  };
}
function createSubChildProxy(resolveParent, bindings, options) {
  const initial = resolveParent().child(bindings, options);
  const entry = makeResolvedEntry(initial);
  return wrapEntryInProxy({ resolveParent, bindings: {}, options }, entry);
}
function makeDeferredSubChild(resolveParent) {
  return (bindings, options) => createSubChildProxy(resolveParent, bindings, options);
}
function childMethodFor(spec, entry) {
  return makeDeferredSubChild(() => resolveChild(spec, entry));
}
function applySetBindings(spec, entry, bindings) {
  const current = resolveChild(spec, entry);
  current.setBindings(bindings);
  entry.chindings = captureChindings(current);
  return true;
}
function setBindingsMethodFor(spec, entry) {
  return (bindings) => applySetBindings(spec, entry, bindings);
}
function reflectChildProperty(spec, entry, prop) {
  if (prop === "child") return childMethodFor(spec, entry);
  if (prop === "setBindings") return setBindingsMethodFor(spec, entry);
  const child2 = resolveChild(spec, entry);
  return Reflect.get(child2, prop);
}
function assignChildProperty(spec, entry, props) {
  const child2 = resolveChild(spec, entry);
  const didAssign = Reflect.set(child2, props.key, props.value);
  if (didAssign && props.key === "level") entry.levelOverride = child2.level;
  return didAssign;
}
function handleGetTrap(spec, entry, prop) {
  return reflectChildProperty(spec, entry, prop);
}
function makeChildProxyHandler(spec, entry) {
  return {
    /**
     * Proxy `get` trap — delegates to {@link handleGetTrap}.
     * @param _target - Unused proxy target placeholder.
     * @param prop - Property name being accessed.
     * @returns Reflected pino logger property value.
     */
    get: (_target, prop) => handleGetTrap(spec, entry, prop),
    /**
     * Proxy `set` trap — delegates to {@link assignChildProperty}.
     * @param _target - Unused proxy target placeholder.
     * @param key - Property name being written.
     * @param value - Assigned value.
     * @returns True when the write succeeded.
     */
    set: (_target, key, value) => assignChildProperty(spec, entry, { key, value })
  };
}
function makeInitialEntry() {
  return {
    resolved: false,
    generation: -1,
    chindings: false,
    bindingsFormatter: false,
    levelOverride: false
  };
}
function wrapEntryInProxy(spec, entry) {
  const target = {};
  const handler = makeChildProxyHandler(spec, entry);
  return Reflect.construct(Proxy, [target, handler]);
}
function createDeferredProxy(spec) {
  const entry = makeInitialEntry();
  return wrapEntryInProxy(spec, entry);
}
function buildDeferredLogger(name) {
  return createDeferredProxy({ resolveParent: getRootLogger, bindings: { module: name } });
}
var ChildLoggerProxy_default = buildDeferredLogger;

// src/Scrapers/Pipeline/Logging/LoggerNaming.ts
var FILE_EXT_RE = /\.(?:ts|js|tsx|jsx|mjs|cjs)$/;
var PASCAL_SPLIT_RE = /([a-z0-9])([A-Z])/g;
function basenameFromUrl(metaUrl) {
  const cleaned = metaUrl.split("?")[0].split("#")[0];
  const lastSlash = cleaned.lastIndexOf("/");
  if (lastSlash < 0) return cleaned;
  return cleaned.substring(lastSlash + 1);
}
function deriveLogName(metaUrl) {
  const last = basenameFromUrl(metaUrl);
  const stem = last.replace(FILE_EXT_RE, "");
  const kebab = stem.replaceAll(PASCAL_SPLIT_RE, "$1-$2").toLowerCase();
  return kebab;
}
var LoggerNaming_default = deriveLogName;

// src/Scrapers/Pipeline/Logging/Debug.ts
function getDebug(metaUrl) {
  const name = LoggerNaming_default(metaUrl);
  return ChildLoggerProxy_default(name);
}

// src/Scrapers/Pipeline/Banks/Hapoalim/scrape/HapoalimWalkGuard.ts
var LOG = getDebug(import.meta.url);
var UNKNOWN = { verdict: "unknown", newest: "", asked: "", detail: "" };
function orderMessage(label, result) {
  const head = `walk-order ${label}`;
  if (result.detail === "") return `${head}: ${result.verdict}`;
  const shouted = result.verdict.toUpperCase();
  return `${head}: ${shouted} \u2014 ${result.detail}`;
}
function reportOrder(label, result) {
  const message = orderMessage(label, result);
  const isFault = result.detail !== "";
  if (isFault) LOG.warn({ message });
  else LOG.debug({ message });
  return result;
}
function gradeAdvance(args, asked) {
  const base = { newest: args.newest, asked };
  const didAdvance = args.oldest !== asked;
  if (didAdvance || !args.capped) return { ...base, verdict: "honoured", detail: "" };
  const seen = `asked=${asked} oldest=${args.oldest}`;
  const stalled = `${seen}; a full page held one day, so the cursor cannot advance`;
  return { ...base, verdict: "stalled", detail: stalled };
}
function gradeCursorPage(args, asked) {
  if (args.newest === asked) return gradeAdvance(args, asked);
  const seen = `asked=${asked} newest=${args.newest}`;
  const base = { newest: args.newest, asked };
  const truncated = `${seen}; page truncated at its recent end`;
  if (args.newest < asked) return { ...base, verdict: "violated", detail: truncated };
  const beyond = `${seen}; page carried rows newer than the bound it was given`;
  return { ...base, verdict: "beyond", detail: beyond };
}
function gradePage(args) {
  if (args.asked === false) return UNKNOWN;
  return gradeCursorPage(args, args.asked);
}
function assessWalkOrder(args) {
  if (args.newest === "") return reportOrder(args.label, UNKNOWN);
  const graded = gradePage(args);
  return reportOrder(args.label, graded);
}

// src/Scrapers/Pipeline/Banks/Hapoalim/scrape/HapoalimShapeTxns.ts
var HAPOALIM_DATE_FMT = "YYYYMMDD";
var TXN_PAGE_SIZE = "1000";
var SERVER_PAGE_SIZE_FIELD = "numItemsPerPage";
var ROW_DATE_FIELD = "eventDate";
var DATE_TOKEN = /^\d{8}$/;
var WALK_GUARD_LABEL = "hapoalim/txns";
var TXN_PAGE_UUID = "/current-account/transactions";
function startOf2(ctx) {
  return bankMomentOfInstant(ctx.options.startDate).format(HAPOALIM_DATE_FMT);
}
function endOf2(ctx) {
  const windowEnd = ScrapeWindowEnd_default(ctx);
  return bankMomentOfInstant(windowEnd).format(HAPOALIM_DATE_FMT);
}
function txnsQuery(acct, endDate, ctx) {
  const paging = `appId=${HAPOALIM_APP_ID}&numItemsPerPage=${TXN_PAGE_SIZE}&sortCode=1`;
  const range = `retrievalEndDate=${endDate}&retrievalStartDate=${startOf2(ctx)}`;
  return `${paging}&${range}&accountId=${acct.composite}&lang=he`;
}
function txnsUrl3(acct, cursor, ctx) {
  const endDate = cursor === false ? endOf2(ctx) : cursor;
  const query = txnsQuery(acct, endDate, ctx);
  return literalUrl(`${HAPOALIM_API}/current-account/transactions?${query}`);
}
function txnsHeaders() {
  return {
    ...HAPOALIM_STATIC_HEADERS,
    ...HAPOALIM_POST_HEADERS,
    "content-type": HAPOALIM_TXNS_CONTENT_TYPE,
    pageUuid: TXN_PAGE_UUID,
    uuid: randomUUID()
  };
}
function pageWasCapped(resp, rowCount) {
  const serverPageSize = resp[SERVER_PAGE_SIZE_FIELD];
  if (typeof serverPageSize !== "number" || serverPageSize <= 0) return false;
  return rowCount >= serverPageSize;
}
function usableDates(rows) {
  return rows.map((row) => row[ROW_DATE_FIELD]).map(String).filter((value) => DATE_TOKEN.test(value));
}
function oldestDay(rows) {
  const dates = usableDates(rows);
  if (dates.length === 0) return false;
  const [firstDate] = dates;
  const oldest = dates.reduce((a, b) => a < b ? a : b, firstDate);
  return oldest;
}
function nextEndFor(rows, ctx) {
  const nextEnd = oldestDay(rows);
  if (nextEnd === false) return false;
  return nextEnd < startOf2(ctx) ? false : nextEnd;
}
function newestDay(rows) {
  const dates = usableDates(rows);
  if (dates.length === 0) return "";
  const [firstDate] = dates;
  return dates.reduce((a, b) => a > b ? a : b, firstDate);
}
function oldestOrEmpty(rows) {
  const oldest = oldestDay(rows);
  return oldest === false ? "" : oldest;
}
var ORDER_FAULTS = /* @__PURE__ */ new Set(["violated", "beyond"]);
function checkWalkOrder(args, rows, capped) {
  const oldest = oldestOrEmpty(rows);
  const newest = newestDay(rows);
  const asked = args.cursor;
  const result = assessWalkOrder({ asked, newest, oldest, capped, label: WALK_GUARD_LABEL });
  const isFault = ORDER_FAULTS.has(result.verdict);
  args.ledger?.noteWhen("walkOrderViolated", isFault);
  return result;
}
function txnsExtractPage4(args) {
  const resp = args.body;
  const rows = resp.transactions ?? [];
  const wasCapped = pageWasCapped(resp, rows.length);
  checkWalkOrder(args, rows, wasCapped);
  if (!wasCapped) return { items: rows, nextCursor: false };
  return { items: rows, nextCursor: nextEndFor(rows, args.ctx) };
}
function txnsVars4() {
  return [];
}

// src/Scrapers/Pipeline/Banks/Hapoalim/scrape/HapoalimShape.ts
var HAPOALIM_SHAPE = {
  stepName: "HapoalimScrape",
  accountNumberOf: accountNumberOf4,
  customer: {
    buildVars: noVars3,
    extractAccounts: extractAccounts3,
    urlTag: customerUrl3,
    method: "GET",
    extraHeaders: HAPOALIM_STATIC_HEADERS
  },
  balance: {
    buildVars: noVars3,
    extract: balanceExtract3,
    urlTag: balanceUrl3,
    method: "GET",
    extraHeaders: HAPOALIM_STATIC_HEADERS
  },
  transactions: {
    buildVars: txnsVars4,
    extractPage: txnsExtractPage4,
    windowNarrowing: "windowEnd",
    // The walk re-asks the oldest day inclusively, so page N+1 re-serves rows
    // page N already delivered — see `oldestDay` in HapoalimShapeTxns.ts.
    pagesMayOverlap: true,
    urlTag: txnsUrl3,
    method: "POST",
    extraHeaders: txnsHeaders
  }
};
var HapoalimShape_default = HAPOALIM_SHAPE;

// src/Scrapers/Pipeline/Banks/Isracard/scrape/IsracardShape.ts
var ISRACARD_SHAPE = RingShape_default({
  stepName: "IsracardScrape",
  windowNarrowing: "periodEnumeration",
  ring: ISRACARD_RING
});
var IsracardShape_default = ISRACARD_SHAPE;
var WARM_TOKEN_PREFIX = "v1.";
var IDENTITY_TAG_CHARS = 16;
var TAG_KEY_FALLBACK_SALT = "israeli-bank-scrapers/warm-token-account-tag/v1";
var TAG_KEY_BYTES = 32;
var TAG_SALT_BYTES = 16;
var COOKIE_FIELD_TYPES = {
  name: "string",
  value: "string",
  domain: "string",
  path: "string",
  hostOnly: "boolean",
  secure: "boolean",
  expiresEpochS: "number"
};
var COOKIE_FIELDS = Object.keys(COOKIE_FIELD_TYPES);
function randomSalt() {
  return randomBytes(TAG_SALT_BYTES).toString("hex");
}
function tagKeyBytes(key, salt) {
  const effectiveSalt = salt.length > 0 ? salt : TAG_KEY_FALLBACK_SALT;
  return scryptSync(key, effectiveSalt, TAG_KEY_BYTES);
}
function identityTag(text, key = "", salt = "") {
  if (key.length === 0) {
    const legacy = createHash("sha256").update(text, "utf8").digest("hex");
    return legacy.slice(0, IDENTITY_TAG_CHARS);
  }
  const bytes = tagKeyBytes(key, salt);
  const keyed = createHmac("sha256", bytes).update(text, "utf8").digest("hex");
  return keyed.slice(0, IDENTITY_TAG_CHARS);
}
function identityMatches(tag, text, options = {}) {
  const key = options.key ?? "";
  const salt = options.salt ?? "";
  if (salt.length > 0) return key.length > 0 && tag === identityTag(text, key, salt);
  if (tag === identityTag(text)) return true;
  if (key.length === 0) return false;
  return tag === identityTag(text, key);
}
function accountsJson(accounts) {
  const trimmed = accounts.map((account) => account.trim());
  return JSON.stringify(trimmed);
}
function tagFields(text, key) {
  if (key.length === 0) return { a: identityTag(text) };
  const n = randomSalt();
  return { a: identityTag(text, key, n), n };
}
function accountsMatch(tag, accounts, options = {}) {
  const json = accountsJson(accounts);
  return identityMatches(tag, json, options);
}
function isRecordValue(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isListValue(value) {
  return Array.isArray(value);
}
function isStoredCookie(value) {
  if (!isRecordValue(value)) return false;
  return COOKIE_FIELDS.every((field) => typeof value[field] === COOKIE_FIELD_TYPES[field]);
}
function projectCookie(cookie) {
  const { name, value, domain, path: path5, expiresEpochS } = cookie;
  const flags = { hostOnly: cookie.hostOnly, secure: cookie.secure };
  return { name, value, domain, path: path5, ...flags, expiresEpochS };
}
function textAt(record, key) {
  const value = record[key];
  return typeof value === "string" ? value : "";
}
function wrapJsonText(json) {
  const body = Buffer.from(json, "utf8").toString("base64url");
  return `${WARM_TOKEN_PREFIX}${body}`;
}
function parseJsonBody(text, failure) {
  try {
    const parsed = JSON.parse(text);
    return succeed(parsed);
  } catch {
    return failure;
  }
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/WarmCarryBundle.ts
var WARM_BUNDLE_REJECTIONS = {
  size: "token longer than maxTokenChars",
  prefix: "not a v1 carry-bundle token",
  encoding: "token body is not canonical base64url",
  json: "token body is not JSON",
  schema: "token body is not a carry bundle",
  provider: "token belongs to another provider",
  account: "token belongs to another account",
  slots: "token slots do not match the config",
  cookies: "token cookies do not match the config",
  cookie: "token holds a bad cookie record",
  session: "this run has no cookie session",
  unbound: "no account to bind the token to"
};
function reject(reason) {
  return fail("GENERIC" /* Generic */, WARM_BUNDLE_REJECTIONS[reason]);
}
function isUnbound(accounts) {
  if (accounts.length === 0) return true;
  return accounts.some((account) => account.trim().length === 0);
}
function unwrapBody(token, maxChars) {
  if (token.length > maxChars) return reject("size");
  if (!token.startsWith(WARM_TOKEN_PREFIX)) return reject("prefix");
  const body = token.slice(WARM_TOKEN_PREFIX.length);
  const bytes = Buffer.from(body, "base64url");
  if (bytes.toString("base64url") !== body) return reject("encoding");
  const text = bytes.toString("utf8");
  return succeed(text);
}
function isBundleEnvelope(value) {
  if (!isRecordValue(value)) return false;
  const isTagged = typeof value.p === "string" && typeof value.a === "string";
  return isTagged && isRecordValue(value.s);
}
function readSlots(stored, slots) {
  const entries = slots.map((slot) => [slot, textAt(stored, slot)]);
  const isExact = Object.keys(stored).length === slots.length;
  const isFilled = entries.every(([, text]) => text.length > 0);
  if (!isExact || !isFilled) return reject("slots");
  const carry = Object.fromEntries(entries);
  return succeed(carry);
}
function readCookies(envelope, hasCookies) {
  if (Object.hasOwn(envelope, "c") !== hasCookies) return reject("cookies");
  if (!hasCookies) return succeed(false);
  const cookies = envelope.c;
  if (!isListValue(cookies) || !cookies.every(isStoredCookie)) return reject("cookie");
  const projected = cookies.map(projectCookie);
  return succeed(projected);
}
function ownerMismatch(envelope, expected) {
  if (envelope.p !== expected.provider) return "provider";
  const nonce = typeof envelope.n === "string" ? envelope.n : "";
  const key = nonce.length > 0 ? expected.tagKey ?? "" : "";
  if (!accountsMatch(envelope.a, expected.accounts, { key, salt: nonce })) return "account";
  return false;
}
function readContents(envelope, expected) {
  const carry = readSlots(envelope.s, expected.slots);
  if (!isOk(carry)) return carry;
  const cookies = readCookies(envelope, expected.hasCookies);
  if (!isOk(cookies)) return cookies;
  return succeed({ carry: carry.value, cookies: cookies.value });
}
function checkEnvelope(value, expected) {
  if (!isBundleEnvelope(value)) return reject("schema");
  const mismatch = ownerMismatch(value, expected);
  if (mismatch !== false) return reject(mismatch);
  return readContents(value, expected);
}
function encodeWarmBundle(identity, bundle) {
  if (isUnbound(identity.accounts)) return reject("unbound");
  const accounts = accountsJson(identity.accounts);
  const tag = tagFields(accounts, identity.tagKey ?? "");
  const jar = bundle.cookies === false ? {} : { c: bundle.cookies.map(projectCookie) };
  const json = JSON.stringify({ p: identity.provider, ...tag, s: bundle.carry, ...jar });
  const token = wrapJsonText(json);
  return succeed(token);
}
function decodeWarmBundle(token, expected) {
  if (isUnbound(expected.accounts)) return reject("unbound");
  const text = unwrapBody(token, expected.maxChars);
  if (!isOk(text)) return text;
  const failure = reject("json");
  const parsed = parseJsonBody(text.value, failure);
  if (!isOk(parsed)) return parsed;
  return checkEnvelope(parsed.value, expected);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/DeviceIdentity/Formats/RiskMinderMfpBlocks.ts
var MFP_SCREEN = { width: "1080", height: "2209", orientation: "1" };
var MFP_TELEPHONY = {
  imeiNumber: null,
  carrierIsoCountryCode: "il",
  carrierName: "unknown",
  carrierMobileCountryCode: null,
  simOperatorName: "unknown",
  carrierMobileNetworkCode: "0",
  networkType: "GPRS",
  phoneType: "GSM",
  simIsoCountryCode: "il",
  isRoamingNetwork: false,
  cellIpAddress: null,
  simSerialNumber: null,
  subscriberId: null
};
var MFP_CAMERA = {
  numberOfCameras: null,
  rearCamera: null,
  frontCamera: null,
  autoFocus: null,
  flash: null,
  rearCameraSupportedSizes: null,
  rearCameraSupportedFormats: null,
  frontCameraSupportedSizes: null,
  frontCameraSupportedFormats: null
};
var MFP_BLUETOOTH = { macAddress: null, supported: null };
var MFP_EXTRA = { account: null, securityPolicy: true };
var MFP_LOCATION = { latitude: null, longitude: null };
var MFP_SYSTEM_STATIC = {
  user: "node",
  cpuAbi2: "",
  serial: "unknown",
  tags: "release-keys",
  radio: "1.0.0.0",
  processName: "node",
  systemName: "Android OS",
  jailBroken: false,
  debuggerAttached: false,
  totalDiskSpace: "0",
  brand: "node",
  manufacturer: "node"
};

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/DeviceIdentity/Formats/RiskMinderMfp.ts
var RISK_MINDER_MFP_KEY = "risk-minder-mfp";
var MAX_SIGNATURE_CHARS = 8192;
var INVALID = "device signature invalid";
var COLLECTOR = "Android";
var COLLECTOR_VERSION = "8.2.4.1";
function isRecord2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function systemIdOf(seed) {
  return {
    platform: "Android34",
    androidId: seed,
    osVersion: "14",
    id: seed.toUpperCase(),
    type: "user"
  };
}
function systemDeviceOf(profile) {
  return {
    deviceName: profile.hostName,
    model: profile.cpuModel,
    board: profile.arch,
    host: profile.hostName
  };
}
function systemCpuOf(profile) {
  return { cpuAbi: profile.arch, hardware: profile.arch };
}
function systemLocaleOf(profile) {
  return { locale: profile.locale, timeZone: profile.timeZone };
}
function systemCapacityOf(profile) {
  return { totalMemory: profile.totalMemory, numberOfProcessors: profile.cpuCount };
}
function systemRuntimeOf(profile) {
  const cpu = systemCpuOf(profile);
  const locale = systemLocaleOf(profile);
  const capacity = systemCapacityOf(profile);
  return { ...MFP_SYSTEM_STATIC, ...cpu, ...locale, ...capacity };
}
function systemOf(profile, seed) {
  const identity = systemIdOf(seed);
  const device = systemDeviceOf(profile);
  const runtime = systemRuntimeOf(profile);
  return { ...identity, ...device, ...runtime };
}
function wifiIdentityOf(profile) {
  return {
    connected: true,
    macAddress: profile.network.macAddress,
    ipAddress: profile.network.ipAddress
  };
}
function wifiAddressOf(profile) {
  return {
    netmaskAddress: profile.network.netmaskAddress,
    gatewayAddress: profile.network.gatewayAddress,
    broadcastAddress: profile.network.broadcastAddress,
    userEnabled: true
  };
}
function wifiOf(profile) {
  return { ...wifiIdentityOf(profile), ...wifiAddressOf(profile) };
}
function identityBlockOf(profile, seed) {
  return {
    collector: COLLECTOR,
    collectorVersion: COLLECTOR_VERSION,
    system: systemOf(profile, seed),
    screen: { displayId: seed, ...MFP_SCREEN },
    browser: { userAgent: profile.userAgent }
  };
}
function networkBlockOf(profile) {
  return { wifi: wifiOf(profile), telephony: MFP_TELEPHONY };
}
function hardwareBlockOf() {
  return {
    camera: MFP_CAMERA,
    bluetooth: MFP_BLUETOOTH,
    extra: MFP_EXTRA,
    location: MFP_LOCATION
  };
}
function deviceBlockOf(profile, seed) {
  return {
    ...identityBlockOf(profile, seed),
    ...networkBlockOf(profile),
    ...hardwareBlockOf()
  };
}
function signatureOf(profile, seed) {
  const deviceSignature = deviceBlockOf(profile, seed);
  return JSON.stringify({ deviceSignature, ipAddress: profile.network.ipAddress });
}
function hasAndroidId(value) {
  if (!isRecord2(value) || !isRecord2(value.deviceSignature)) return false;
  const signature = value.deviceSignature;
  if (!isRecord2(signature.system)) return false;
  const androidId = signature.system.androidId;
  return typeof androidId === "string" && androidId.length > 0;
}
function parseOf(value) {
  try {
    const parsed = JSON.parse(value);
    return succeed(parsed);
  } catch {
    return fail("GENERIC" /* Generic */, INVALID);
  }
}
function validate(value) {
  if (value.length === 0 || value.length > MAX_SIGNATURE_CHARS) {
    return fail("GENERIC" /* Generic */, INVALID);
  }
  const parsed = parseOf(value);
  if (!isOk(parsed)) return parsed;
  return hasAndroidId(parsed.value) ? succeed(true) : fail("GENERIC" /* Generic */, INVALID);
}
function generate(profile, seed) {
  const value = signatureOf(profile, seed);
  return succeed(value);
}
var RISK_MINDER_MFP_FORMAT = {
  key: RISK_MINDER_MFP_KEY,
  generate,
  validate
};
var RiskMinderMfp_default = RISK_MINDER_MFP_FORMAT;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/DeviceIdentity/DeviceSignatureFormats.ts
var DEVICE_SIGNATURE_FORMATS = {
  [RiskMinderMfp_default.key]: RiskMinderMfp_default
};
var DeviceSignatureFormats_default = DEVICE_SIGNATURE_FORMATS;
var NODE_USER_AGENT = "Dalvik 2.1.0 (Linux; U; Android 14; node)";
var DEFAULT_NETWORK = {
  ipAddress: "127.0.0.1",
  netmaskAddress: "255.0.0.0",
  macAddress: "00:00:00:00:00:00",
  gatewayAddress: "127.0.0.1",
  broadcastAddress: "127.255.255.255"
};
function firstIpv4() {
  const interfaces = os2__default.networkInterfaces();
  const all = Object.values(interfaces).flatMap((list) => list ?? []);
  return all.find((item) => item.family === "IPv4" && !item.internal) ?? false;
}
function octetsOf(address) {
  return address.split(".").map(Number);
}
function boundsOf(address, netmask) {
  const ip = octetsOf(address);
  const mask = octetsOf(netmask);
  const network = ip.map((octet, index) => octet & (mask[index] ?? 0));
  const broadcast = ip.map((octet, index) => octet | ~(mask[index] ?? 0) & 255);
  return { network: network.join("."), broadcast: broadcast.join(".") };
}
function gatewayOf(network, netmask) {
  const prefixLength = octetsOf(netmask).reduce(
    (total, octet) => total + octet.toString(2).replaceAll("0", "").length,
    0
  );
  if (prefixLength >= 31) return "0.0.0.0";
  const [a, b, c, d] = octetsOf(network);
  return [String(a), String(b), String(c), String(d + 1)].join(".");
}
function networkFrom(item) {
  const bounds = boundsOf(item.address, item.netmask);
  return {
    ipAddress: item.address,
    netmaskAddress: item.netmask,
    macAddress: item.mac,
    gatewayAddress: gatewayOf(bounds.network, item.netmask),
    broadcastAddress: bounds.broadcast
  };
}
function networkOf() {
  const item = firstIpv4();
  return item === false ? DEFAULT_NETWORK : networkFrom(item);
}
function machineIdentityOf(cpus) {
  const host = { hostName: os2__default.hostname(), platform: process.platform, arch: os2__default.arch() };
  const cpu = { cpuModel: cpus[0]?.model ?? os2__default.arch(), cpuCount: cpus.length };
  return { ...host, ...cpu };
}
function machineMemoryOf() {
  return { totalMemory: os2__default.totalmem() };
}
function machineOf(cpus) {
  const identity = machineIdentityOf(cpus);
  const memory = machineMemoryOf();
  return { ...identity, ...memory };
}
function localeOf(resolved) {
  return { locale: resolved.locale, timeZone: resolved.timeZone, userAgent: NODE_USER_AGENT };
}
function readHostProfile() {
  const cpus = os2__default.cpus();
  const resolved = Intl.DateTimeFormat().resolvedOptions();
  return { ...machineOf(cpus), ...localeOf(resolved), network: networkOf() };
}
var HostProfile_default = readHostProfile;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/DeviceIdentity/DeviceIdentityProvider.ts
var UNKNOWN_FORMAT = "device identity format unknown";
var MISSING_SCOPE = "device identity scope missing";
var SEED_BYTES = 8;
var SEED_CHARS = 16;
function suppliedValue(credentials, field) {
  const value = credentials[field];
  return typeof value === "string" && value.trim() !== "" ? value : "";
}
function withValues(credentials, config, values) {
  const [deviceSeed, signature] = values;
  return { ...credentials, [config.seedSlot]: deviceSeed, [config.credential]: signature };
}
function tagKeyOf(source) {
  const password = suppliedValue(source.credentials, "password");
  if (password !== "") return password;
  return source.warmStart.accountTagKey ?? "";
}
function expectationOf(source) {
  const accounts = source.warmStart.accountFields.map(
    (field) => suppliedValue(source.credentials, field)
  );
  const { provider, slots, cookies: hasCookies, maxTokenChars } = source.warmStart;
  const tagKey = tagKeyOf(source);
  return { provider, accounts, tagKey, slots, hasCookies, maxChars: maxTokenChars };
}
function carriedSeed(source) {
  const token = suppliedValue(source.credentials, source.warmStart.credsField);
  if (token === "") return "";
  const expected = expectationOf(source);
  const decoded = decodeWarmBundle(token, expected);
  return isOk(decoded) ? decoded.value.carry[source.seedSlot] : "";
}
function tokenSeedOf(credentials, config, warmStart) {
  if (warmStart?.kind !== "carry-bundle") return "";
  if (!warmStart.slots.includes(config.seedSlot)) return "";
  return carriedSeed({ credentials, warmStart, seedSlot: config.seedSlot });
}
function signatureSeedOf(deviceSeed, scope) {
  const digest = createHmac("sha256", deviceSeed).update(scope, "utf8").digest("hex");
  return digest.slice(0, SEED_CHARS);
}
function seedsOf(runtime, credentials) {
  const scope = suppliedValue(credentials, runtime.config.scopeField);
  if (scope === "") return fail("GENERIC" /* Generic */, MISSING_SCOPE);
  const stored = tokenSeedOf(credentials, runtime.config, runtime.warmStart);
  const deviceSeed = stored !== "" ? stored : randomBytes(SEED_BYTES).toString("hex");
  return succeed({ deviceSeed, signatureSeed: signatureSeedOf(deviceSeed, scope) });
}
function overrideOf(runtime, credentials) {
  const value = suppliedValue(credentials, runtime.config.credential);
  if (value === "") return false;
  const checked = runtime.format.validate(value);
  return isOk(checked) ? succeed(value) : checked;
}
function signatureOf2(runtime, credentials, signatureSeed) {
  const override = overrideOf(runtime, credentials);
  if (override !== false) return override;
  const profile = runtime.readProfile();
  return runtime.format.generate(profile, signatureSeed);
}
function ensureFor(runtime, credentials) {
  const seeds = seedsOf(runtime, credentials);
  if (!isOk(seeds)) return seeds;
  const signature = signatureOf2(runtime, credentials, seeds.value.signatureSeed);
  if (!isOk(signature)) return signature;
  const values = [seeds.value.deviceSeed, signature.value];
  const enriched = withValues(credentials, runtime.config, values);
  return succeed(enriched);
}
function providerOf(runtime) {
  const ensure = (credentials) => ensureFor(runtime, credentials);
  return succeed({ ensure });
}
function runtimeOf(config, options, warmStart) {
  const formats = options.formats ?? DeviceSignatureFormats_default;
  const format = Object.hasOwn(formats, config.format) ? formats[config.format] : false;
  if (format === false) return false;
  return { config, format, warmStart, readProfile: options.readProfile ?? HostProfile_default };
}
function createDeviceIdentityProvider(config, warmStart, options = {}) {
  const runtime = runtimeOf(config, options, warmStart);
  if (runtime === false) return fail("GENERIC" /* Generic */, UNKNOWN_FORMAT);
  return providerOf(runtime);
}
var DeviceIdentityProvider_default = createDeviceIdentityProvider;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/DeviceIdentity/DeviceIdentityEnricher.ts
function enricherOf(provider) {
  return (credentials) => provider.ensure(credentials);
}
function builtEnricher(config, warmStart) {
  const provider = DeviceIdentityProvider_default(config, warmStart);
  if (!isOk(provider)) return () => provider;
  return enricherOf(provider.value);
}
function deviceIdentityEnricherOf(config, warmStart) {
  if (config === void 0) return none();
  const enrich = builtEnricher(config, warmStart);
  return some(enrich);
}

// src/Scrapers/Pipeline/Mediator/Api/ApiMediatorAccessor.ts
function pickPresent(slot) {
  if (slot.has !== true) return none();
  const v = slot.value;
  if (v === void 0) return none();
  return some(v);
}
function readSlot(ctx) {
  const slot = ctx.apiMediator;
  if (slot === void 0) return none();
  return pickPresent(slot);
}
function resolveApiMediator(ctx, label) {
  const present = readSlot(ctx);
  if (!isSome(present)) return fail("GENERIC" /* Generic */, `${label}: ApiMediator missing`);
  return succeed(present.value);
}
var ApiMediatorAccessor_default = resolveApiMediator;

// src/Scrapers/Pipeline/Types/CallbackDeadline.ts
var DEFAULT_CALLBACK_TIMEOUT_MS = 3e4;
var MAX_TIMER_MS = 2147483647;
var RUN_ABORT_MESSAGE = "scrape aborted";
var CallbackTimeoutError = class extends ScraperError {
};
function timeoutRejection(reject4) {
  return () => {
    reject4(new CallbackTimeoutError("callback timed out"));
    return true;
  };
}
function abortRejection(reject4) {
  return () => {
    reject4(new ScraperError(RUN_ABORT_MESSAGE));
    return true;
  };
}
function callbackBudget(timeoutMs) {
  if (timeoutMs === void 0) return DEFAULT_CALLBACK_TIMEOUT_MS;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return DEFAULT_CALLBACK_TIMEOUT_MS;
  const wholeMs = Math.floor(timeoutMs);
  return Math.min(wholeMs, MAX_TIMER_MS);
}
function clearTimer(timer) {
  if (timer === false) return false;
  globalThis.clearTimeout(timer);
  return true;
}
function ownedTimeout(ms) {
  let timer = false;
  const promise = new Promise((_resolve, reject4) => {
    const fire = timeoutRejection(reject4);
    timer = globalThis.setTimeout(fire, ms);
  });
  return { promise, dispose: clearTimer.bind(null, timer) };
}
function abortWait(signal) {
  let removeListener = disposeNothing;
  const promise = new Promise((_resolve, reject4) => {
    const listener = abortRejection(reject4);
    signal.addEventListener("abort", listener, { once: true });
    removeListener = makeDispose(signal, listener);
  });
  return { promise, dispose: removeListener };
}
function disposeNothing() {
  return true;
}
function makeDispose(signal, listener) {
  return () => {
    signal.removeEventListener("abort", listener);
    return true;
  };
}
function runAbortWait() {
  const signal = currentAbortSignal();
  if (signal === false) return false;
  if (signal.aborted) {
    const rejected = Promise.reject(new ScraperError(RUN_ABORT_MESSAGE));
    return { promise: rejected, dispose: disposeNothing };
  }
  return abortWait(signal);
}
function disposeWaits(timeout, abort) {
  timeout.dispose();
  if (abort !== false) abort.dispose();
  return true;
}
function throwIfAborted(signal, work) {
  if (signal === false || !signal.aborted) return false;
  work.catch(() => void 0);
  throw new ScraperError(RUN_ABORT_MESSAGE);
}
async function withCallbackDeadline(work, timeoutMs) {
  const signal = currentAbortSignal();
  throwIfAborted(signal, work);
  const ms = callbackBudget(timeoutMs);
  const timeout = ownedTimeout(ms);
  const abort = runAbortWait();
  const races = abort === false ? [work, timeout.promise] : [work, timeout.promise, abort.promise];
  const cleanup = disposeWaits.bind(null, timeout, abort);
  return Promise.race(races).finally(cleanup);
}
var CallbackDeadline_default = withCallbackDeadline;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/ApiDirectCallActions.shared.ts
var PHASE_LABEL = "api-direct-call";
var OTP_CREDS_FIELD = "otpCodeRetriever";
var COLD_FALLBACK_DETAIL = {
  otp: "fell back to the full SMS login",
  password: "fell back to the full cold login"
};
var COLD_FALLBACK_WARM_FAILED = "warm start with the stored long-term token did not succeed";
var COLD_FALLBACK_STALE = "stored long-term token failed the local freshness check";
var COLD_FALLBACK_DEGRADED = "warm session was rejected mid-run";
function buildThrowFailure(label, error) {
  const message = toErrorMessage(error);
  return fail("GENERIC" /* Generic */, `${PHASE_LABEL} ${label} threw: ${message}`);
}
async function safeInvoke(label, fn) {
  try {
    return await fn();
  } catch (error) {
    return buildThrowFailure(label, error);
  }
}
function coldFallbackDetail(config) {
  const hasOtpStep = config.steps.some((step) => step.preHook?.awaitCredsField === OTP_CREDS_FIELD);
  const kind = hasOtpStep ? "otp" : "password";
  return COLD_FALLBACK_DETAIL[kind];
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/ApiDirectCallActions.callback.ts
function logCallbackThrow(ctx, error) {
  const errorName = errorNameOf(error);
  ctx.logger.warn({ message: `${PHASE_LABEL} onAuthFlowComplete callback threw ${errorName}` });
  return false;
}
async function runAuthFlowCallback(args) {
  try {
    const work = args.bundle.callback(args.bundle.payload);
    const pending = Promise.resolve(work);
    await CallbackDeadline_default(pending, args.ctx.options.callbackTimeoutMs);
    return true;
  } catch (error) {
    return logCallbackThrow(args.ctx, error);
  }
}
function pickAuthCallback(ctx) {
  const opts = ctx.options;
  if (opts.onAuthFlowComplete === void 0) return none();
  return some(opts.onAuthFlowComplete);
}
function pickInvocationBundle(args) {
  const callbackOpt = pickAuthCallback(args.ctx);
  if (!isSome(callbackOpt)) return none();
  const longTermToken = args.strategy.getLatestLongTermToken();
  if (longTermToken.length === 0) return none();
  const payload = { longTermToken, bearer: args.bearer };
  return some({ callback: callbackOpt.value, payload });
}
async function invokeAuthFlowComplete(ctx, strategy, bearer) {
  const bundleOpt = pickInvocationBundle({ ctx, strategy, bearer });
  if (!isSome(bundleOpt)) return false;
  return runAuthFlowCallback({ ctx, bundle: bundleOpt.value });
}
var ApiDirectCallActions_callback_default = invokeAuthFlowComplete;

// src/Scrapers/Pipeline/Mediator/Credentials/PhoneFormatter.ts
var IL_COUNTRY_CODE = "972";
var MIN_DIGITS = 10;
function checkDigitsLength(raw) {
  if (raw.length >= MIN_DIGITS) return succeed(raw);
  return fail(
    "GENERIC" /* Generic */,
    `phoneNumber: expected \u2265${String(MIN_DIGITS)} digits, got ${String(raw.length)}`
  );
}
function checkDigitsOnly(raw) {
  if (/^\d+$/.test(raw)) return succeed(raw);
  return fail(
    "GENERIC" /* Generic */,
    "phoneNumber: must be digits-only international form (no +, -, spaces)"
  );
}
function checkCountryCode(raw) {
  if (raw.startsWith(IL_COUNTRY_CODE)) return succeed(raw);
  return fail(
    "GENERIC" /* Generic */,
    `phoneNumber: must start with country code ${IL_COUNTRY_CODE}`
  );
}
var DIGIT_CHECKS = [
  checkDigitsLength,
  checkDigitsOnly,
  checkCountryCode
];
function reduceDigitCheck(acc, check, raw) {
  if (!isOk(acc)) return acc;
  return check(raw);
}
function validateInternationalDigits(raw) {
  const seed = succeed(raw);
  return DIGIT_CHECKS.reduce(
    (acc, check) => reduceDigitCheck(acc, check, raw),
    seed
  );
}
function applyPhoneFormat(args) {
  if (args.format === "international-plus") return `+${args.cc}${args.local}`;
  if (args.format === "international-dash") return `${args.cc}-${args.local}`;
  if (args.format === "international-flat") return `${args.cc}${args.local}`;
  return args.local;
}
function formatDigits(digits, format) {
  const cc = digits.slice(0, IL_COUNTRY_CODE.length);
  const local = digits.slice(IL_COUNTRY_CODE.length);
  return applyPhoneFormat({ cc, local, format });
}
var WIRE_DECORATION = {
  "international-plus": "+",
  "international-dash": "-",
  "international-flat": "",
  "local-only": ""
};
function stripWireDecoration(raw, format) {
  const decoration = WIRE_DECORATION[format];
  if (!decoration) return raw;
  return raw.split(decoration).join("");
}
function isAlreadyWireForm(raw, format) {
  const digits = stripWireDecoration(raw, format);
  const validated = validateInternationalDigits(digits);
  if (!isOk(validated)) return false;
  return formatDigits(validated.value, format) === raw;
}
function formatPhoneNumber(raw, format) {
  if (isAlreadyWireForm(raw, format)) return succeed(raw);
  const validated = validateInternationalDigits(raw);
  if (!isOk(validated)) return validated;
  const formatted = formatDigits(validated.value, format);
  return succeed(formatted);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/ApiDirectCallActions.phone.ts
function phoneShape(raw) {
  return {
    len: raw.length,
    startsWith972: raw.startsWith("972"),
    hasDash: raw.includes("-"),
    hasPlus: raw.includes("+"),
    hasSpace: raw.includes(" "),
    leadingZero: raw.startsWith("0")
  };
}
function collectNormaliseBundle(ctx) {
  const config = ctx.config;
  if (!("transport" in config) || !config.transport) return false;
  const format = config.transport.phoneNumberFormat;
  if (format === void 0) return false;
  const creds = ctx.credentials;
  const raw = creds.phoneNumber;
  if (typeof raw !== "string") return false;
  return { ctx, raw, format, rawShape: phoneShape(raw) };
}
function failUnusablePhone(bundle, reason) {
  const { ctx, format, rawShape } = bundle;
  const message = `${reason} (cannot be normalised to the ${format} wire format)`;
  ctx.logger.error({ module: PHASE_LABEL, format, rawShape }, message);
  return fail("INVALID_PHONE_NUMBER" /* InvalidPhoneNumber */, message);
}
function applyWireFormat(bundle, wireValue) {
  const { ctx, format, rawShape } = bundle;
  const wireShape = phoneShape(wireValue);
  const msg = "phoneNumber normalised (PII-safe shape only)";
  ctx.logger.info({ module: PHASE_LABEL, format, rawShape, wireShape }, msg);
  const credsBag = ctx.credentials;
  const next = { ...credsBag, phoneNumber: wireValue };
  const credentials = next;
  return { ...ctx, credentials };
}
function applyWireOutcome(bundle) {
  const wire = formatPhoneNumber(bundle.raw, bundle.format);
  if (!isOk(wire)) return failUnusablePhone(bundle, wire.errorMessage);
  const next = applyWireFormat(bundle, wire.value);
  return succeed(next);
}
function withNormalisedCreds(ctx) {
  const bundle = collectNormaliseBundle(ctx);
  if (bundle === false) return succeed(ctx);
  return applyWireOutcome(bundle);
}
var ApiDirectCallActions_phone_default = withNormalisedCreds;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/ApiDirectCallActions.persistent.ts
var LEGACY_MODE = { kind: "legacy" };
function isMalformedInput(facts) {
  return facts.isMalformed;
}
function hasStateWithLegacyToken(facts) {
  return facts.hasState && facts.hasLegacyToken;
}
function hasCallbackWithLegacyToken(facts) {
  return facts.hasCallback && facts.hasLegacyToken;
}
function hasStateWithoutCallback(facts) {
  return facts.hasState && !facts.hasCallback;
}
function hasCallbackWithoutAccount(facts) {
  return facts.hasCallback && !facts.hasAccount;
}
var OPTION_RULES = [
  { category: "malformed", isViolated: isMalformedInput },
  { category: "state-with-legacy-token", isViolated: hasStateWithLegacyToken },
  { category: "callback-with-legacy-token", isViolated: hasCallbackWithLegacyToken },
  { category: "state-without-callback", isViolated: hasStateWithoutCallback },
  { category: "account", isViolated: hasCallbackWithoutAccount }
];
function readCredText(creds, field) {
  const value = creds[field];
  return typeof value === "string" ? value : "";
}
function hasLegacyToken(config, creds) {
  const field = config.warmStart?.credsField;
  if (field === void 0) return false;
  return readCredText(creds, field).length > 0;
}
function collectFacts(args, hasToken) {
  const { isMalformed, state, onUpdate } = args.input;
  const account = readCredText(args.creds, args.block.accountField);
  const hasAccount = account.length > 0;
  const presence = { hasState: state.has, hasCallback: onUpdate.has };
  return { isMalformed, ...presence, hasLegacyToken: hasToken, hasAccount };
}
function modeBase(args, onUpdate) {
  const account = readCredText(args.creds, args.block.accountField);
  const callbackTimeoutMs = args.input.callbackTimeoutMs;
  return { block: args.block, onUpdate, account, callbackTimeoutMs };
}
function buildDurableMode(args, onUpdate) {
  const base = modeBase(args, onUpdate);
  const { state } = args.input;
  return state.has ? { kind: "resume", ...base, encodedState: state.value } : { kind: "enroll", ...base };
}
function pickValidMode(args) {
  const { onUpdate } = args.input;
  if (!onUpdate.has) return LEGACY_MODE;
  return buildDurableMode(args, onUpdate.value);
}
function resolveForBlock(args, hasToken) {
  const facts = collectFacts(args, hasToken);
  const broken = OPTION_RULES.find((rule) => rule.isViolated(facts));
  if (broken !== void 0) {
    return fail("GENERIC" /* Generic */, `persistent auth options invalid: ${broken.category}`);
  }
  const mode = pickValidMode(args);
  return succeed(mode);
}
function resolvePersistentAuthMode(config, input, creds) {
  const block = config.persistentAuth;
  if (block === void 0) return succeed(LEGACY_MODE);
  const hasToken = hasLegacyToken(config, creds);
  return resolveForBlock({ block, input, creds }, hasToken);
}
var ApiDirectCallActions_persistent_default = resolvePersistentAuthMode;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/ApiDirectCallActions.pre.ts
var PERSISTENT_AUTH_OPTION_KEYS = /* @__PURE__ */ new Set([
  "persistentAuthState",
  "onPersistentAuthStateUpdate"
]);
function withoutPersistentAuthOptions(merged) {
  const entries = Object.entries(merged);
  const kept = entries.filter(([key]) => !PERSISTENT_AUTH_OPTION_KEYS.has(key));
  return Object.fromEntries(kept);
}
function mergeOptionsIntoCreds(ctx) {
  const opts = ctx.options;
  const creds = ctx.credentials;
  return withoutPersistentAuthOptions({ ...opts, ...definedOnly(creds) });
}
function definedOnly(record) {
  const supplied = Object.entries(record).filter(([, value]) => value !== void 0);
  return Object.fromEntries(supplied);
}
function readStateOption(ctx) {
  const state = ctx.options.persistentAuthState;
  if (typeof state !== "string") return none();
  return some(state);
}
function readUpdateOption(ctx) {
  const onUpdate = ctx.options.onPersistentAuthStateUpdate;
  if (typeof onUpdate !== "function") return none();
  return some(onUpdate);
}
function isWrongType(value, expected) {
  if (value === void 0) return false;
  return typeof value !== expected;
}
function readPersistentAuthInput(ctx) {
  const rawState = ctx.options.persistentAuthState;
  const rawUpdate = ctx.options.onPersistentAuthStateUpdate;
  const isMalformed = isWrongType(rawState, "string") || isWrongType(rawUpdate, "function");
  const input = { state: readStateOption(ctx), onUpdate: readUpdateOption(ctx), isMalformed };
  return { ...input, callbackTimeoutMs: ctx.options.callbackTimeoutMs };
}
function classifyLoginKind(config, creds) {
  if (config.warmStart === void 0) return "sms-otp";
  const stored = creds[config.warmStart.credsField];
  if (typeof stored !== "string" || stored.length === 0) return "sms-otp";
  if (config.jwtClaims === void 0) return "stored-jwt-stale";
  if (isJwtFresh(stored, config.jwtClaims)) return "stored-jwt-fresh";
  return "stored-jwt-stale";
}
function resolveContextAuthMode(config, ctx) {
  const input = readPersistentAuthInput(ctx);
  const creds = mergeOptionsIntoCreds(ctx);
  return ApiDirectCallActions_persistent_default(config, input, creds);
}
function classifyRunKind(config, ctx) {
  const mode = resolveContextAuthMode(config, ctx);
  if (isOk(mode) && mode.value.kind === "resume") return "password-only";
  const creds = mergeOptionsIntoCreds(ctx);
  return classifyLoginKind(config, creds);
}
async function runApiDirectCallPre(config, ctx) {
  await Promise.resolve();
  const kind = classifyRunKind(config, ctx);
  ctx.logger.debug({ message: `[api-direct-call] PRE kind='${kind}' config-driven` });
  return succeed(ctx);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/AuthModePolicy.ts
var HEADER_POLICY = { installHeader: true, rearmOnReject: true };
var COOKIE_POLICY = { installHeader: false, rearmOnReject: false };
function recoverPerRequest(policy) {
  return policy;
}
function recoverWholeScrape(policy) {
  return { ...policy, rearmOnReject: false, wholeScrapeRecovery: true };
}
var AUTH_RECOVERIES = {
  "per-request": recoverPerRequest,
  "whole-scrape": recoverWholeScrape
};
function formatRaw(token) {
  return token;
}
function formatBearer(token) {
  return `Bearer ${token}`;
}
function formatPrefixed(token, prefix) {
  return `${prefix}${token}`;
}
function formatNone() {
  return "";
}
var AUTH_SCHEMES = {
  raw: { policy: HEADER_POLICY, format: formatRaw },
  bearer: { policy: HEADER_POLICY, format: formatBearer },
  prefixed: { policy: HEADER_POLICY, format: formatPrefixed },
  none: { policy: COOKIE_POLICY, format: formatNone }
};
function schemeRowOf(config) {
  const scheme = config.authScheme ?? "raw";
  return AUTH_SCHEMES[scheme];
}
function authPolicyOf(config) {
  const { policy } = schemeRowOf(config);
  const overlay = AUTH_RECOVERIES[config.authRecovery ?? "per-request"];
  return overlay(policy);
}
function formatAuthValue(config, token) {
  const { format } = schemeRowOf(config);
  return format(token, config.authPrefix ?? "");
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/ApiDirectCallActions.prime.ts
function emptyHeaderFail() {
  return fail("GENERIC" /* Generic */, `${PHASE_LABEL} ACTION empty header`);
}
async function primeAndCheck(bus, policy) {
  const primed = await safeInvoke("ACTION primeSession", () => bus.primeSession());
  if (!isOk(primed)) return primed;
  if (!policy.installHeader) return primed;
  if (primed.value.length === 0) return emptyHeaderFail();
  return primed;
}
function applyAuthPolicy(bus, config) {
  const policy = authPolicyOf(config);
  bus.setAuthPolicy(policy);
  return policy;
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/SessionCarryProjection.ts
function projectSessionCarry(snapshot, allowlist) {
  if (allowlist === void 0) return snapshot;
  const held = allowlist.filter((slot) => Object.hasOwn(snapshot, slot));
  const entries = held.map((slot) => [slot, snapshot[slot]]);
  return Object.fromEntries(entries);
}
var SessionCarryProjection_default = projectSessionCarry;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/ApiDirectCallActions.recovery.ts
function warnOnRecoveredWarmSession(args, wasWarm) {
  if (!wasWarm) return false;
  const detail = `${COLD_FALLBACK_DEGRADED}; ${args.fallbackDetail}`;
  args.ctx.logger.warn({ message: `${PHASE_LABEL} ${detail}` });
  return true;
}
var REGRANTED_NOTE = "re-granted the session token";
function reportRecovery(args, wasWarm) {
  const isResumed = args.strategy.lastRecoveryResumed?.() ?? false;
  if (!isResumed) return warnOnRecoveredWarmSession(args, wasWarm);
  args.ctx.logger.info({ message: `${PHASE_LABEL} ${REGRANTED_NOTE}` });
  return false;
}
function makeRecoveryHook(args) {
  const { bus, ctx, strategy, sessionCarry } = args;
  return async (header, wasWarm) => {
    reportRecovery(args, wasWarm);
    const snapshot = strategy.getLatestCarrySnapshot();
    const session = SessionCarryProjection_default(snapshot, sessionCarry);
    bus.setSessionContext(session);
    await ApiDirectCallActions_callback_default(ctx, strategy, header);
  };
}
var ApiDirectCallActions_recovery_default = makeRecoveryHook;

// src/Scrapers/Pipeline/Mediator/Api/ApiMediator.authReject.ts
var AUTH_REJECT_REGEX = /\s(?:401|403):\s/;
var AUTH_REJECTED_SUFFIX_REGEX = /\sHTTP (?:401|403)$/;
function isAuthRejectionMessage(message) {
  return AUTH_REJECT_REGEX.test(message);
}
function isAuthRejectedFailure(failure) {
  if (isTerminalFailure(failure)) return false;
  if (failure.authRejected === true) return true;
  if (isNonAuthMessage(failure)) return false;
  if (failure.httpStatus !== void 0) return isAuthStatus(failure.httpStatus);
  return isAuthRejectionMessage(failure.errorMessage) || AUTH_REJECTED_SUFFIX_REGEX.test(failure.errorMessage);
}
function isNonAuthMessage(failure) {
  return failure.shapeGuardFailure === true || failure.messageOnlyFailure === true;
}
function isAuthStatus(status) {
  return status === 401 || status === 403;
}
var ApiMediator_authReject_default = isAuthRejectedFailure;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/WarmStartKind.ts
function warmCarryField(config) {
  const warm = config.warmStart;
  if (warm === void 0 || !("carryField" in warm)) return "";
  return warm.carryField;
}
function carryWarmOf(config) {
  const warm = config.warmStart;
  if (warm === void 0 || warm.kind === "cookie-jar" || warm.kind === "carry-bundle") {
    return false;
  }
  return warm;
}
function cookieJarWarmOf(config) {
  const warm = config.warmStart;
  if (warm?.kind !== "cookie-jar") return false;
  return warm;
}
function carryBundleWarmOf(config) {
  const warm = config.warmStart;
  if (warm?.kind !== "carry-bundle") return false;
  return warm;
}
function boundWarmOf(config) {
  const jar = cookieJarWarmOf(config);
  if (jar !== false) return jar;
  return carryBundleWarmOf(config);
}
function isBoundWarmToken(config) {
  if (boundWarmOf(config) !== false) return true;
  const warm = carryWarmOf(config);
  return warm !== false && warm.provider !== void 0 && warm.accountFields !== void 0;
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.fallback.ts
function allowAnyFailure() {
  return true;
}
var COLD_FALLBACK_GATES = {
  any: allowAnyFailure,
  "auth-rejected": ApiMediator_authReject_default
};
function coldFallbackOf(config) {
  const bundle = carryBundleWarmOf(config);
  if (bundle === false) return "any";
  return bundle.coldFallback;
}
function mayEscalateWarmFailureImpl(config, failure) {
  const fallback = coldFallbackOf(config);
  const gate = COLD_FALLBACK_GATES[fallback];
  return gate(failure);
}
var TokenStrategyFromConfig_fallback_default = mayEscalateWarmFailureImpl;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/CookieHandoff.ts
function keepShared() {
  return true;
}
function isolateCookies(bus, slot) {
  const jar = bus.cookies;
  slot.handoffCookies = jar?.exportAll();
  jar?.clear();
  return true;
}
var COOKIE_HANDOFFS = {
  shared: keepShared,
  isolate: isolateCookies
};
function handOffCookies(args, slot) {
  const mode = args.config.cookieHandoff ?? "shared";
  const handOff = COOKIE_HANDOFFS[mode];
  return handOff(args.bus, slot);
}
var CookieHandoff_default = handOffCookies;
function keyIdOf(publicKeyDer) {
  const hash = createHash("sha256");
  const updated = hash.update(publicKeyDer);
  return updated.digest("hex");
}
function packKeypair(privateKey, publicKey) {
  const publicKeyDer = publicKey.export({ type: "spki", format: "der" });
  const publicKeyBase64 = publicKeyDer.toString("base64");
  const keyIdHex = keyIdOf(publicKeyDer);
  return { privateKey, publicKeyDer, publicKeyBase64, keyIdHex };
}
function generateEcP256() {
  const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const bundle = packKeypair(pair.privateKey, pair.publicKey);
  return succeed(bundle);
}
function generateRsa2048() {
  const pair = generateKeyPairSync("rsa", { modulusLength: 2048, publicExponent: 65537 });
  const bundle = packKeypair(pair.privateKey, pair.publicKey);
  return succeed(bundle);
}
var KEYPAIR_GENERATORS = {
  "ECDSA-P256": generateEcP256,
  "RSA-2048": generateRsa2048
};
function generateKeypair(algorithm) {
  const factory = KEYPAIR_GENERATORS[algorithm];
  if (factory === void 0) {
    return fail("GENERIC" /* Generic */, `unsupported signer algorithm: ${algorithm}`);
  }
  return factory();
}
var P256_CURVE_NAME = "prime256v1";
var KEY_SHAPE_BY_ALGORITHM = {
  "ECDSA-P256": { keyType: "ec", namedCurve: P256_CURVE_NAME },
  "RSA-2048": { keyType: "rsa", modulusLength: 2048 }
};
function hasKeyShape(key, algorithm) {
  const shape = KEY_SHAPE_BY_ALGORITHM[algorithm];
  if (key.type !== "private" || key.asymmetricKeyType !== shape.keyType) return false;
  const details = key.asymmetricKeyDetails ?? {};
  return details.namedCurve === shape.namedCurve && details.modulusLength === shape.modulusLength;
}
function isKeypairFor(keypair, algorithm) {
  if (!hasKeyShape(keypair.privateKey, algorithm)) return false;
  const publicKey = createPublicKey(keypair.privateKey);
  const derived = packKeypair(keypair.privateKey, publicKey);
  if (derived.keyIdHex !== keypair.keyIdHex) return false;
  if (derived.publicKeyBase64 !== keypair.publicKeyBase64) return false;
  return derived.publicKeyDer.equals(keypair.publicKeyDer);
}
function tryParsePkcs8(der) {
  try {
    return createPrivateKey({ key: der, format: "der", type: "pkcs8" });
  } catch {
    return false;
  }
}
function parseCanonicalEcP256(pkcs8Base64) {
  const der = Buffer.from(pkcs8Base64, "base64");
  if (der.length === 0 || der.toString("base64") !== pkcs8Base64) return false;
  const privateKey = tryParsePkcs8(der);
  if (privateKey === false) return false;
  if (!hasKeyShape(privateKey, "ECDSA-P256")) return false;
  return privateKey;
}
function importEcP256Pkcs8(pkcs8Base64) {
  const privateKey = parseCanonicalEcP256(pkcs8Base64);
  if (privateKey === false) return fail("GENERIC" /* Generic */, "persisted EC key invalid");
  const publicKey = createPublicKey(privateKey);
  const bundle = packKeypair(privateKey, publicKey);
  return succeed(bundle);
}
function exportEcP256Pkcs8(keypair) {
  if (!isKeypairFor(keypair, "ECDSA-P256")) {
    return fail("GENERIC" /* Generic */, "EC key export invalid");
  }
  const der = keypair.privateKey.export({ type: "pkcs8", format: "der" });
  const pkcs8Base64 = der.toString("base64");
  return succeed(pkcs8Base64);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Envelope/JsonPointer.ts
function missFail(path5) {
  return fail("GENERIC" /* Generic */, `json-pointer miss at ${path5}`);
}
function stepArray(arr, key, path5) {
  const idx = Number(key);
  const isValid = Number.isInteger(idx) && idx >= 0 && idx < arr.length;
  if (!isValid) return missFail(path5);
  return succeed(arr[idx]);
}
function stepObject(obj, key, path5) {
  if (!Object.hasOwn(obj, key)) return missFail(path5);
  return succeed(obj[key]);
}
function isPlainObject(entry) {
  if (entry === null) return false;
  if (typeof entry !== "object") return false;
  return !Array.isArray(entry);
}
function stepArrayPick(arr, propName, path5) {
  const matched = arr.find((entry) => {
    if (!isPlainObject(entry)) return false;
    return Object.hasOwn(entry, propName);
  });
  if (matched === void 0) return missFail(path5);
  return succeed(matched[propName]);
}
function makeKvPredicate(k, v) {
  return (entry) => isPlainObject(entry) && Object.hasOwn(entry, k) && entry[k] === v;
}
function stepArrayFilter(arr, expr, path5) {
  const eq = expr.indexOf("=");
  if (eq <= 0) return missFail(path5);
  const k = expr.slice(0, eq);
  const v = expr.slice(eq + 1);
  const predicate = makeKvPredicate(k, v);
  const matched = arr.find(predicate);
  return matched === void 0 ? missFail(path5) : succeed(matched);
}
function dispatchPick(cursor, key, path5) {
  if (!Array.isArray(cursor)) return missFail(path5);
  const propName = key.slice(1);
  return stepArrayPick(cursor, propName, path5);
}
function dispatchFilter(cursor, key, path5) {
  if (!Array.isArray(cursor)) return missFail(path5);
  const expr = key.slice(1);
  return stepArrayFilter(cursor, expr, path5);
}
function stepInto(cursor, key, path5) {
  if (cursor === null) return missFail(path5);
  const isPick = key.startsWith("*") && key.length > 1;
  if (isPick) return dispatchPick(cursor, key, path5);
  const isFilter = key.startsWith("?") && key.length > 1;
  if (isFilter) return dispatchFilter(cursor, key, path5);
  if (Array.isArray(cursor)) return stepArray(cursor, key, path5);
  if (typeof cursor !== "object") return missFail(path5);
  return stepObject(cursor, key, path5);
}
function reduceParts(args) {
  if (args.parts.length === 0) return succeed(args.cursor);
  const [head, ...rest] = args.parts;
  const stepped = stepInto(args.cursor, head, args.pointer);
  if (!isOk(stepped)) return stepped;
  return reduceParts({ cursor: stepped.value, parts: rest, pointer: args.pointer });
}
function decodeSegment(raw) {
  const slashFixed = raw.replaceAll("~1", "/");
  return slashFixed.replaceAll("~0", "~");
}
function walkPointer(doc, pointer) {
  if (pointer === "" || pointer === "/") return succeed(doc);
  const split = pointer.split("/");
  const rawParts = split.slice(1);
  const parts = rawParts.map(decodeSegment);
  return reduceParts({ cursor: doc, parts, pointer });
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Template/CookieRef.ts
var MAX_RAW_CHARS = 4096;
function noCookies() {
  return none();
}
function decodeOrFalse(raw) {
  if (raw.length > MAX_RAW_CHARS) return false;
  try {
    return decodeURIComponent(raw);
  } catch {
    return false;
  }
}
function resolveCookieRef(name, lookup = noCookies) {
  const found = lookup(name);
  if ("success" in found) return found;
  if (!found.has) return fail("GENERIC" /* Generic */, `ref cookie.${name} miss`);
  const decoded = decodeOrFalse(found.value);
  if (decoded === false) return fail("GENERIC" /* Generic */, `ref cookie.${name} bad`);
  return succeed(decoded);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Template/RefResolver.ts
function coerceToJsonValue(value) {
  if (value === null) return succeed(null);
  const t = typeof value;
  if (t === "string" || t === "number" || t === "boolean") return succeed(value);
  if (t === "object") return succeed(value);
  return fail("GENERIC" /* Generic */, `ref value is not JSON-serialisable: ${t}`);
}
function handleFingerprint(_token, scope) {
  if (scope.fingerprint === void 0) {
    return fail(
      "GENERIC" /* Generic */,
      "ref fingerprint requested but scope.fingerprint is absent"
    );
  }
  return succeed(scope.fingerprint);
}
function handleUuid() {
  const uuid = randomUUID();
  return succeed(uuid);
}
function handleNow() {
  const nowMs = Date.now();
  const seconds = Math.floor(nowMs / 1e3);
  return succeed(seconds);
}
function handleNowMs() {
  const nowMs = Date.now();
  return succeed(nowMs);
}
function resolveEcKey(pair) {
  if (pair.ec === void 0) return fail("GENERIC" /* Generic */, "scope.keypair.ec is absent");
  return succeed(pair.ec.publicKeyBase64);
}
function resolveRsaKey(pair) {
  if (pair.rsa === void 0) return fail("GENERIC" /* Generic */, "scope.keypair.rsa is absent");
  return succeed(pair.rsa.publicKeyBase64);
}
function handleKeypair(token, scope) {
  const pair = scope.keypair;
  if (pair === void 0) {
    return fail("GENERIC" /* Generic */, `ref ${token} requested but scope.keypair is absent`);
  }
  if (token === "keypair.ec.publicKeyBase64") return resolveEcKey(pair);
  if (token === "keypair.rsa.publicKeyBase64") return resolveRsaKey(pair);
  return fail("GENERIC" /* Generic */, `unknown keypair ref: ${token}`);
}
function handleCarry(token, scope) {
  const name = token.slice("carry.".length);
  if (!Object.hasOwn(scope.carry, name)) {
    return fail("GENERIC" /* Generic */, `ref carry.${name} missing from scope.carry`);
  }
  return succeed(scope.carry[name]);
}
function handleCreds(token, scope) {
  const field = token.slice("creds.".length);
  const value = scope.creds[field];
  if (value === void 0) {
    return fail("GENERIC" /* Generic */, `ref creds.${field} missing from scope.creds`);
  }
  return coerceToJsonValue(value);
}
function handleConfig(token, scope) {
  const dotted = token.slice("config.".length);
  const segments = dotted.split(".");
  const pointer = `/${segments.join("/")}`;
  const walked2 = walkPointer(scope.config, pointer);
  if (!isOk(walked2)) {
    return fail("GENERIC" /* Generic */, `ref config.${dotted} miss`);
  }
  return succeed(walked2.value);
}
function handleCookie(token, scope) {
  const name = token.slice("cookie.".length);
  return resolveCookieRef(name, scope.cookie);
}
var PREFIX_HANDLERS = [
  { prefix: "keypair.", handle: handleKeypair },
  { prefix: "carry.", handle: handleCarry },
  { prefix: "creds.", handle: handleCreds },
  { prefix: "config.", handle: handleConfig },
  { prefix: "cookie.", handle: handleCookie }
];
function prefixMatcher(token) {
  return (e) => token.startsWith(e.prefix);
}
function pickPrefixHandler(token) {
  const matcher = prefixMatcher(token);
  const entry = PREFIX_HANDLERS.find(matcher);
  if (entry === void 0) return false;
  return entry.handle;
}
function resolveRef(token, scope) {
  if (token === "fingerprint") return handleFingerprint(token, scope);
  if (token === "uuid") return handleUuid();
  if (token === "now") return handleNow();
  if (token === "nowMs") return handleNowMs();
  const handler = pickPrefixHandler(token);
  if (handler === false) return fail("GENERIC" /* Generic */, `unknown ref token: ${token}`);
  return handler(token, scope);
}
function resolveRefText(token, scope) {
  const resolved = resolveRef(token, scope);
  if (!isOk(resolved) || typeof resolved.value !== "string") return false;
  return resolved.value;
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Template/JoinTemplate.ts
var PLAIN = (text) => text;
function toBase64(text) {
  const bytes = Buffer.from(text, "utf8");
  return bytes.toString("base64");
}
var JOIN_ENCODERS = {
  plain: PLAIN,
  base64: toBase64
};
function partText(part, scope) {
  if (typeof part !== "string") return succeed(part.literal);
  const resolved = resolveRef(part, scope);
  if (!isOk(resolved)) return resolved;
  if (typeof resolved.value === "string") return succeed(resolved.value);
  return fail("GENERIC" /* Generic */, `$join part ${part} is not a string`);
}
function absorbPart(scope, acc, part) {
  if (!isOk(acc)) return acc;
  const text = partText(part, scope);
  if (!isOk(text)) return text;
  return succeed(acc.value + text.value);
}
function joinParts(parts, scope) {
  const seed = succeed("");
  return parts.reduce((acc, part) => absorbPart(scope, acc, part), seed);
}
function hydrateJoin(node, scope) {
  const spec = node.$join;
  const joined2 = joinParts(spec.parts, scope);
  if (!isOk(joined2)) return joined2;
  const encode = JOIN_ENCODERS[spec.encode ?? "plain"];
  const encoded = encode(joined2.value);
  return succeed(`${spec.prefix ?? ""}${encoded}`);
}
var JoinTemplate_default = hydrateJoin;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Template/MergeTemplate.ts
function isFlatStrings(value) {
  if (!isPlainObject(value)) return false;
  return Object.values(value).every((field) => typeof field === "string");
}
function refuseBase(base) {
  return fail("GENERIC" /* Generic */, `$merge base ${base} not a flat string record`);
}
function hydrateMerge(args) {
  const { node, scope, hydrateSet } = args;
  const { base, set } = node.$merge;
  const resolved = resolveRef(base, scope);
  if (!isOk(resolved)) return resolved;
  if (!isFlatStrings(resolved.value)) return refuseBase(base);
  const overlay = hydrateSet(set, scope);
  if (!isOk(overlay)) return overlay;
  return succeed({ ...resolved.value, ...overlay.value });
}
var MergeTemplate_default = hydrateMerge;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Template/RefPresence.ts
function isCarryAbsent(name, scope) {
  return !Object.hasOwn(scope.carry, name);
}
function isCredAbsent(name, scope) {
  return scope.creds[name] === void 0;
}
function isCookieAbsent(name, scope) {
  if (scope.cookie === void 0) return true;
  const found = scope.cookie(name);
  return "has" in found && !found.has;
}
var ABSENCE_CHECKS = [
  { prefix: "carry.", isAbsent: isCarryAbsent },
  { prefix: "creds.", isAbsent: isCredAbsent },
  { prefix: "cookie.", isAbsent: isCookieAbsent }
];
function isRefAbsent(token, scope) {
  const family = ABSENCE_CHECKS.find((entry) => token.startsWith(entry.prefix));
  if (family === void 0) return false;
  const name = token.slice(family.prefix.length);
  return family.isAbsent(name, scope);
}
var RefPresence_default = isRefAbsent;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Template/GenericBodyTemplate.ts
function coerceJson(value) {
  if (value === null) return succeed(null);
  const t = typeof value;
  if (t === "string" || t === "number" || t === "boolean") return succeed(value);
  if (t === "object") return succeed(value);
  return fail("GENERIC" /* Generic */, `template literal not JSON-serialisable: ${t}`);
}
function classify(node) {
  if (Array.isArray(node)) return "array";
  if (typeof node !== "object") return "record";
  const asRec = node;
  if (Object.hasOwn(asRec, "$literal")) return "literal";
  if (Object.hasOwn(asRec, "$ref")) return "ref";
  if (Object.hasOwn(asRec, "$join")) return "join";
  if (Object.hasOwn(asRec, "$merge")) return "merge";
  return "record";
}
function hydrateLiteral(node) {
  const asLit = node;
  return coerceJson(asLit.$literal);
}
function hydrateRef(node, scope) {
  const asRef = node;
  return resolveRef(asRef.$ref, scope);
}
function isDroppedEntry(child2, scope) {
  if (classify(child2) !== "ref") return false;
  const ref = child2;
  return ref.optional === true && RefPresence_default(ref.$ref, scope);
}
function absorbEntry(args) {
  if (!isOk(args.acc)) return args.acc;
  const [key, child2] = args.entry;
  if (isDroppedEntry(child2, args.scope)) return args.acc;
  const hydrated = hydrate(child2, args.scope);
  if (!isOk(hydrated)) return hydrated;
  return succeed({ ...args.acc.value, [key]: hydrated.value });
}
function hydrateRecord(node, scope) {
  const entries = Object.entries(node);
  const seed = succeed({});
  const outcome = entries.reduce(
    (acc, entry) => absorbEntry({ scope, acc, entry }),
    seed
  );
  if (!outcome.success) return outcome;
  return succeed(outcome.value);
}
function absorbArrayItem(scope, acc, child2) {
  if (!isOk(acc)) return acc;
  const hydrated = hydrate(child2, scope);
  if (!isOk(hydrated)) return hydrated;
  return succeed([...acc.value, hydrated.value]);
}
function hydrateArray(node, scope) {
  const items = node;
  const seed = succeed([]);
  const outcome = items.reduce(
    (acc, child2) => absorbArrayItem(scope, acc, child2),
    seed
  );
  if (!outcome.success) return outcome;
  return succeed(outcome.value);
}
var DISPATCH_LITERAL = (node) => hydrateLiteral(node);
var DISPATCH_MERGE = (node, scope) => MergeTemplate_default({ node, scope, hydrateSet: hydrateRecord });
var SHAPE_HYDRATORS = {
  literal: DISPATCH_LITERAL,
  ref: hydrateRef,
  join: JoinTemplate_default,
  merge: DISPATCH_MERGE,
  array: hydrateArray,
  record: hydrateRecord
};
function hydrate(template, scope) {
  const shape = classify(template);
  return SHAPE_HYDRATORS[shape](template, scope);
}
var GenericBodyTemplate_default = hydrate;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Fingerprint/GenericFingerprintBuilder.ts
function fingerprintScope(config, carry) {
  return {
    carry,
    creds: {},
    config
  };
}
function buildCollectionResult(fpConfig, config, carry = {}) {
  const scope = fingerprintScope(config, carry);
  return GenericBodyTemplate_default(fpConfig.shape, scope);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.shared.ts
var LOG2 = getDebug(import.meta.url);
var PRINTABLE_ASCII = /^[\x20-\x7E]+$/;
var STRATEGY_NAME_DEFAULT = "ApiDirectCall";
var WARM_REQUIRED_MSG = "makeWarmArgs requires config.warmStart to be set";
function readCredsString(creds, field) {
  const value = creds[field];
  if (typeof value !== "string") return "";
  return value;
}
function accountTagKeyOf(creds, fallback) {
  const password = readCredsString(creds, "password");
  if (password.length > 0) return password;
  return fallback;
}
function isSeedShaped(stored) {
  return stored.length <= MAX_ACCESS_TOKEN_CHARS && PRINTABLE_ASCII.test(stored);
}
function dropMalformedSeed(credsField) {
  LOG2.warn({ credsField }, "Stored warm token is malformed \u2014 running the cold login");
  return false;
}
function isWarmSeedSupplied(config, creds) {
  if (config.warmStart === void 0) return false;
  const value = creds[config.warmStart.credsField];
  return value !== void 0 && value !== null && value !== "";
}
function pickWarmSeed(config, creds) {
  const warm = config.warmStart;
  if (warm === void 0) return false;
  const stored = readCredsString(creds, warm.credsField);
  if (stored.length === 0) return false;
  if (!isSeedShaped(stored)) return dropMalformedSeed(warm.credsField);
  return stored;
}
function makeWarmArgs(args) {
  const warm = args.config.warmStart;
  if (warm === void 0) throw new ScraperError(WARM_REQUIRED_MSG);
  const { config, bus, creds, companyId, initialCarry } = args;
  return { config, bus, creds, companyId, initialCarry, startStepIndex: warm.fromStepIndex };
}
var OVER_LIMIT = "over maxTokenChars";
function skipWarmRestore(credsField, reason) {
  LOG2.warn({ credsField }, `warm start skipped: ${reason}`);
  return false;
}
function skipWarmExport(credsField, reason) {
  LOG2.warn({ credsField }, `warm start export skipped: ${reason}`);
  return "";
}
function publishWithin(limit, token) {
  if (!isOk(token)) return skipWarmExport(limit.credsField, token.errorMessage);
  if (token.value.length <= limit.maxTokenChars) return token.value;
  const chars = String(token.value.length);
  return skipWarmExport(limit.credsField, `${OVER_LIMIT} (${chars} chars)`);
}
function gateFlowKind(config) {
  if (config.flow === "sms-otp") return succeed(true);
  return fail("GENERIC" /* Generic */, `unsupported flow-kind: ${config.flow}`);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/RequiredCreds.ts
var DIGITS = /^\d+$/;
var SIX_DIGITS = /^\d{6}$/;
var BEYOND_LATIN1 = /[\u0100-\uffff]/;
var CRED_RULES = {
  /**
   * Holds something other than whitespace.
   * @param value - Credential value.
   * @returns True when non-blank.
   */
  nonEmpty: (value) => value.trim().length > 0,
  /**
   * Digits only, at least one.
   * @param value - Credential value.
   * @returns True when all digits.
   */
  digits: (value) => DIGITS.test(value),
  /**
   * Exactly six digits.
   * @param value - Credential value.
   * @returns True when six digits.
   */
  sixDigits: (value) => SIX_DIGITS.test(value),
  /**
   * Not blank, and every char fits ISO-8859-1 (≤ U+00FF), so a `form-latin1`
   * step can send it.
   * @param value - Credential value.
   * @returns True when non-blank and Latin-1.
   */
  latin1: (value) => value.trim().length > 0 && !BEYOND_LATIN1.test(value)
};
var MISSING_CREDS_PREFIX = "Missing or malformed credentials: ";
function isCredSound(creds, entry) {
  const [field, rule] = entry;
  const value = readCredsString(creds, field);
  return CRED_RULES[rule](value);
}
function checkCredentialRules(creds, requiredCreds) {
  const entries = Object.entries(requiredCreds ?? {});
  const bad = entries.filter((entry) => !isCredSound(creds, entry));
  if (bad.length === 0) return succeed(true);
  const names = bad.map(([field]) => field).join(", ");
  return fail("GENERIC" /* Generic */, `${MISSING_CREDS_PREFIX}${names}`);
}
function checkRequiredCreds(config, creds) {
  return checkCredentialRules(creds, config.requiredCreds);
}
var RequiredCreds_default = checkRequiredCreds;

// src/Scrapers/Pipeline/Strategy/Fetch/UrlRule.ts
function isCleanHttps(target) {
  if (target.protocol !== "https:") return false;
  if (target.username !== "" || target.password !== "") return false;
  return !target.href.includes("#");
}
function isPathAllowed(target, rule) {
  const path5 = target.pathname.toLowerCase();
  return rule.paths.some((allowed) => allowed.toLowerCase() === path5);
}
function holdsOnce(params, entry) {
  const values = params.getAll(entry[0]);
  return values.length === 1 && values[0] === entry[1];
}
function hasOnlyRequiredKeys(params, required) {
  const keys = [...params.keys()];
  const isUnique = new Set(keys).size === keys.length;
  return isUnique && keys.every((key) => Object.hasOwn(required, key));
}
function isQueryAllowed(target, rule) {
  const required = rule.query ?? {};
  const params = target.searchParams;
  const entries = Object.entries(required);
  if (!entries.every((entry) => holdsOnce(params, entry))) return false;
  return rule.exactQuery !== true || hasOnlyRequiredKeys(params, required);
}
function decodedPathOf(target) {
  try {
    return decodeURIComponent(target.pathname).toLowerCase();
  } catch {
    return false;
  }
}
function isPathNotDenied(target, rule) {
  const path5 = decodedPathOf(target);
  if (path5 === false) return false;
  const deniedTexts = rule.anyPathExcept.map((denied) => denied.toLowerCase());
  return !deniedTexts.some((denied) => path5.includes(denied));
}
function matchesUrlRule(target, rule) {
  if (target.origin !== rule.origin) return false;
  if ("anyPathExcept" in rule) return isPathNotDenied(target, rule);
  return isPathAllowed(target, rule) && isQueryAllowed(target, rule);
}
function matchesAnyUrlRule(target, rules) {
  if (!isCleanHttps(target)) return false;
  return rules.some((rule) => matchesUrlRule(target, rule));
}
var UrlRule_default = matchesAnyUrlRule;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.classify.checks.ts
var LAST_C0 = 31;
var DEL = 127;
function resolveFirst(resp, pointer) {
  const alternatives = typeof pointer === "string" ? [pointer] : pointer;
  const walks = alternatives.map((alternative) => walkPointer(resp, alternative));
  return walks.find(isOk) ?? fail("GENERIC" /* Generic */, "answer pointer missing");
}
function isControlUnit(unit) {
  const code = unit.codePointAt(0);
  return code !== void 0 && (code <= LAST_C0 || code === DEL);
}
function isSafeText(value, maxChars) {
  if (typeof value !== "string" || value === "") return false;
  if (value.length > maxChars) return false;
  const units = Array.from(value);
  return !units.some(isControlUnit);
}
function isWholeMatch(text, pattern) {
  try {
    const alone = new RegExp(pattern, "u");
    const whole = new RegExp(`^(?:${alone.source})$`, "u");
    return whole.test(text);
  } catch {
    return false;
  }
}
function isTextPass(value, text) {
  if (!isSafeText(value, text.maxChars)) return false;
  return text.pattern === void 0 || isWholeMatch(value, text.pattern);
}
function isEqual(value, check) {
  return value === check.equals;
}
function isListed(value, check) {
  if (typeof value !== "string" && typeof value !== "number") return false;
  return check.oneOf?.includes(value) === true;
}
function hasItems(value, check) {
  return Array.isArray(value) && value.length === check.items;
}
function hasKeys(value, check) {
  return isPlainObject(value) && Object.keys(value).length === check.keys;
}
function isTextKind(value, check) {
  return check.text !== void 0 && isTextPass(value, check.text);
}
var VALUE_CHECKS = {
  equals: isEqual,
  oneOf: isListed,
  items: hasItems,
  keys: hasKeys,
  text: isTextKind
};
var VALUE_KINDS = Object.keys(VALUE_CHECKS);
function hasKind(check) {
  if (check.absent === true) return true;
  return VALUE_KINDS.some((kind) => check[kind] !== void 0);
}
function holdsCheck(resp, check) {
  const found = resolveFirst(resp, check.pointer);
  if (check.absent === true) return !isOk(found);
  if (!isOk(found)) return false;
  const kinds = VALUE_KINDS.filter((kind) => check[kind] !== void 0);
  return kinds.every((kind) => VALUE_CHECKS[kind](found.value, check));
}
function passesCheck(resp, check) {
  if (!hasKind(check)) return false;
  const isHeld = holdsCheck(resp, check);
  return isHeld !== (check.negate === true);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/FlowUrlQuery.ts
var MAX_QUERY_URL_CHARS = 32768;
var MAX_QUERY_VALUE_CHARS = 8192;
function isC1Control(unit) {
  const code = unit.codePointAt(0);
  return code !== void 0 && code >= 128 && code <= 159;
}
function isQueryText(value, maxChars) {
  if (!isSafeText(value, maxChars)) return false;
  if (Buffer.from(value, "utf8").toString("utf8") !== value) return false;
  return !Array.from(value).some(isC1Control);
}
function isQueryKey(key) {
  return isQueryText(key, MAX_QUERY_VALUE_CHARS) && key.trim() !== "";
}
function invalidEncoding(error) {
  if (error instanceof URIError) return false;
  throw error;
}
function hasValidEncoding(search) {
  try {
    decodeURIComponent(search);
    return true;
  } catch (error) {
    return invalidEncoding(error);
  }
}
function queryValue(text, key) {
  if (!isQueryText(text, MAX_QUERY_URL_CHARS) || !isQueryKey(key)) return false;
  const url = URL.parse(text);
  if (url === null || !hasValidEncoding(url.search)) return false;
  const values = url.searchParams.getAll(key);
  if (values.length !== 1 || !isQueryText(values[0], MAX_QUERY_VALUE_CHARS)) return false;
  return values[0];
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/FlowUrlCompose.ts
function isSafePair(pair) {
  const [key, value] = pair;
  return isQueryKey(key) && (value === "" || isQueryText(value, MAX_QUERY_VALUE_CHARS));
}
function safeUrl(text, base) {
  if (!isQueryText(text, MAX_QUERY_URL_CHARS)) return false;
  const url = URL.parse(text, base);
  if (url === null || !isQueryText(url.href, MAX_QUERY_URL_CHARS)) return false;
  if (!hasValidEncoding(url.search) || ![...url.searchParams].every(isSafePair)) return false;
  return url;
}
function isSafeIdentity(identity) {
  return isQueryText(identity, MAX_QUERY_VALUE_CHARS) && identity.trim() !== "";
}
function hasRequiredKeys(entry, merge) {
  if (merge.requiredKeys.length === 0) return false;
  return merge.requiredKeys.every((key) => queryValue(entry.href, key) !== false);
}
function mergeQuery(target, parts, merge) {
  if (parts.length !== 3 || !isSafeIdentity(parts[2]) || !isQueryKey(merge.setKey)) return false;
  const entry = safeUrl(parts[1]);
  if (entry === false || !UrlRule_default(entry, merge.source)) return false;
  if (!hasRequiredKeys(entry, merge)) return false;
  for (const [key, value] of entry.searchParams) target.searchParams.set(key, value);
  target.searchParams.set(merge.setKey, parts[2]);
  return true;
}
function applyMerge(target, parts, op) {
  if (op.merge === void 0) return parts.length === 1;
  return mergeQuery(target, parts, op.merge);
}
function composedUrl(parts, op) {
  if (parts.length === 0) return false;
  const target = safeUrl(parts[0], op.base);
  if (target === false || !UrlRule_default(target, op.source)) return false;
  if (!applyMerge(target, parts, op)) return false;
  if (op.path !== void 0) target.pathname = op.path;
  if (!isQueryText(target.href, MAX_QUERY_URL_CHARS)) return false;
  return UrlRule_default(target, op.url) ? target.href : false;
}
function runUrlCompose(input, op) {
  const url = composedUrl(input.parts, op);
  if (url === false) return fail("GENERIC" /* Generic */, `${input.subject} unformattable`);
  return succeed(url);
}
var FlowUrlCompose_default = runUrlCompose;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/FlowInitCarry.ops.ts
function compiledPattern(source) {
  try {
    return new RegExp(source, "u");
  } catch {
    return false;
  }
}
function anchoredPattern(pattern) {
  if (compiledPattern(pattern) === false) return false;
  return compiledPattern(`^(?:${pattern})$`);
}
function isWholeMatch2(rule, text) {
  const anchored = anchoredPattern(rule.pattern);
  return anchored !== false && anchored.test(text);
}
function runFormat(input, op) {
  const rule = op.rules.find((candidate) => isWholeMatch2(candidate, input.text));
  if (rule === void 0) return fail("GENERIC" /* Generic */, `${input.subject} unformattable`);
  const padded = input.text.padStart(rule.padStart ?? 0, "0");
  return succeed(`${rule.prefix}${padded}`);
}
function runMd5Hex(input) {
  const digest = createHash("md5").update(input.text, "utf8").digest("hex");
  return succeed(digest);
}
function runUrlQuery(input, op) {
  const value = queryValue(input.text, op.key);
  if (value === false) return fail("GENERIC" /* Generic */, `${input.subject} unformattable`);
  const policy = Reflect.get(op, "rejectBlank");
  if (policy !== void 0 && policy !== true)
    return fail("GENERIC" /* Generic */, `${input.subject} unformattable`);
  if (policy === true && value.trim() === "")
    return fail("GENERIC" /* Generic */, `${input.subject} unformattable`);
  return succeed(value);
}
function mappedUrl(text, op) {
  const key = queryValue(text, op.key);
  const parsed = URL.parse(text);
  if (key === false || parsed === null || !Object.hasOwn(op.paths, key)) return false;
  if (!UrlRule_default(parsed, op.source)) return false;
  parsed.pathname = op.paths[key];
  return UrlRule_default(parsed, op.url) ? parsed.href : false;
}
function runUrlPathMap(input, op) {
  const url = mappedUrl(input.text, op);
  if (url === false) return fail("GENERIC" /* Generic */, `${input.subject} unformattable`);
  return succeed(url);
}
var OP_RUNNERS = {
  format: runFormat,
  "md5-hex": runMd5Hex,
  "url-query": runUrlQuery,
  "url-path-map": runUrlPathMap,
  "url-compose": FlowUrlCompose_default
};
function applyDerivedOp(input) {
  const derivedOp = input.op;
  if (derivedOp === void 0) return succeed(input.text);
  const run = OP_RUNNERS[derivedOp.kind];
  return run(input, derivedOp);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/FlowInitCarry.parts.ts
function carryString(slot, carry) {
  const value = carry[slot];
  if (typeof value !== "string") {
    return fail("GENERIC" /* Generic */, `derivedCarry: carry.${slot} missing or non-string`);
  }
  return succeed(value);
}
function credsString(field, creds) {
  const value = creds[field];
  if (typeof value !== "string") {
    return fail("GENERIC" /* Generic */, `derivedCarry: creds.${field} missing or non-string`);
  }
  return succeed(value);
}
function stepConfigPath(args) {
  if (args.cursor === null || typeof args.cursor !== "object") {
    return fail("GENERIC" /* Generic */, `derivedCarry: config.${args.dotted} miss`);
  }
  const head = args.segments[0];
  const child2 = args.cursor[head];
  return succeed(child2);
}
function reduceConfigPath(acc, ctx) {
  if (!isOk(acc)) return acc;
  return stepConfigPath({ cursor: acc.value, segments: [ctx.segment], dotted: ctx.dotted });
}
function coerceConfigWalked(walked2, dotted) {
  if (!isOk(walked2)) return walked2;
  if (typeof walked2.value !== "string") {
    return fail("GENERIC" /* Generic */, `derivedCarry: config.${dotted} non-string`);
  }
  return succeed(walked2.value);
}
function configString(dotted, config) {
  const segments = dotted.split(".");
  const seed = succeed(config);
  const walked2 = segments.reduce(
    (acc, segment) => reduceConfigPath(acc, { segment, dotted }),
    seed
  );
  return coerceConfigWalked(walked2, dotted);
}
function resolveCarryPart(rest, args) {
  return carryString(rest, args.carry);
}
function resolveCredsPart(rest, args) {
  return credsString(rest, args.creds);
}
function resolveConfigPart(rest, args) {
  return configString(rest, args.config);
}
var PART_RULES = [
  { prefix: "carry.", resolve: resolveCarryPart },
  { prefix: "creds.", resolve: resolveCredsPart },
  { prefix: "config.", resolve: resolveConfigPart }
];
function resolveDerivedPart(args) {
  const part = args.part;
  const rule = PART_RULES.find((candidate) => part.startsWith(candidate.prefix));
  if (rule === void 0) {
    return fail("GENERIC" /* Generic */, `derivedCarry part not supported: ${part}`);
  }
  const rest = part.slice(rule.prefix.length);
  return rule.resolve(rest, args);
}
var FlowInitCarry_parts_default = resolveDerivedPart;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/FlowInitCarry.derived.ts
var FLOW_INIT_OWNER = "derivedCarry:";
function evalOnePart(part, ctx) {
  return FlowInitCarry_parts_default({ part, creds: ctx.creds, config: ctx.config, carry: ctx.carry });
}
function reduceDerivedPart(acc, ctx) {
  if (!isOk(acc)) return acc;
  const proc = evalOnePart(ctx.part, ctx.evalCtx);
  if (!isOk(proc)) return proc;
  return succeed([...acc.value, proc.value]);
}
function truncateUtf8(value, maxBytes) {
  const encoded = Buffer.from(value, "utf8");
  if (encoded.length <= maxBytes) return value;
  let end = Math.floor(maxBytes);
  while ((encoded[end] & 192) === 128) end -= 1;
  const slice = encoded.subarray(0, end);
  const decoder = new TextDecoder("utf-8", { fatal: false });
  return decoder.decode(slice);
}
function joinAndTruncate(parts, derived) {
  const joined2 = parts.join(derived.separator ?? "");
  const shaped = derived.transform === "lower" ? joined2.toLowerCase() : joined2;
  if (derived.truncateBytes === void 0) return shaped;
  return truncateUtf8(shaped, derived.truncateBytes);
}
function collectParts(args) {
  const seed = succeed([]);
  return args.derived.parts.reduce(
    (acc, part) => reduceDerivedPart(acc, { part, evalCtx: args }),
    seed
  );
}
function evalDerivedCarry(args) {
  const collected = collectParts(args);
  if (!isOk(collected)) return collected;
  const text = joinAndTruncate(collected.value, args.derived);
  const subject = `${args.owner} ${args.derived.into}`;
  return applyDerivedOp({ text, parts: collected.value, subject, op: args.derived.op });
}
function applyOneDerivation(derived, ctx) {
  const proc = evalDerivedCarry({ ...ctx, derived });
  if (!isOk(proc)) return proc;
  const carry = ctx.carry;
  carry[derived.into] = proc.value;
  return succeed(carry);
}
function reduceDerivation(acc, ctx) {
  if (!isOk(acc)) return acc;
  return applyOneDerivation(ctx.derived, ctx.evalCtx);
}
function buildDerivationCtx(derived, shared) {
  const { creds, config, carry } = shared;
  const owner = shared.owner ?? FLOW_INIT_OWNER;
  const evalCtx = { derived, creds, config, carry, owner };
  return { derived, evalCtx };
}
function applyDerivations(entries, args) {
  const seed = succeed(args.carry);
  return entries.reduce((acc, derived) => {
    const ctx = buildDerivationCtx(derived, args);
    return reduceDerivation(acc, ctx);
  }, seed);
}
function applyDerivedCarry(args) {
  const entries = args.config.derivedCarry ?? [];
  return applyDerivations(entries, args);
}

// src/Scrapers/Pipeline/Types/JsonParseFailure.ts
var POSITION_SUFFIX_RE = / JSON at position (\d+)(?: \(line \d+ column \d+\))?$/;
function positionSuffix(message) {
  const digits = POSITION_SUFFIX_RE.exec(message)?.[1];
  if (digits === void 0) return "";
  return ` at position ${digits}`;
}
function describeJsonParseFailure(caught) {
  const error = toError(caught);
  if (error.name !== "SyntaxError") return error.message;
  const position = positionSuffix(error.message);
  return `invalid JSON (SyntaxError${position})`;
}
var JsonParseFailure_default = describeJsonParseFailure;
var RANDOM_HEX_16_BYTES = 16;
function bootstrapRandomHex16() {
  const hex = randomBytes(RANDOM_HEX_16_BYTES).toString("hex");
  return succeed(hex);
}
function bootstrapRandomHex(bootstrap) {
  const hex = randomBytes(bootstrap.bytes).toString("hex");
  const cased = bootstrap.isUpperCase ? hex.toUpperCase() : hex;
  return succeed(cased);
}
function bootstrapRandomUuid() {
  const uuid = randomUUID();
  return succeed(uuid);
}
var RANDOM_BOOTSTRAPS = {
  "random-hex-16": bootstrapRandomHex16,
  "random-hex": bootstrapRandomHex,
  "random-uuid": bootstrapRandomUuid
};
function isRandomBootstrap(bootstrap) {
  if (typeof bootstrap !== "object" || bootstrap === null) return false;
  const kind = Reflect.get(bootstrap, "kind");
  return typeof kind === "string" && Object.hasOwn(RANDOM_BOOTSTRAPS, kind);
}
function evalRandomBootstrap(bootstrap) {
  const kind = bootstrap.kind;
  const draw = RANDOM_BOOTSTRAPS[kind];
  return draw(bootstrap);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/WarmRawCarry.ts
var WARM_RAW_CARRY_REJECTIONS = {
  size: "token longer than maxTokenChars",
  prefix: "not a v1 raw-carry token",
  encoding: "token body is not canonical base64url",
  json: "token body is not JSON",
  schema: "token body is not a raw-carry token",
  provider: "token belongs to another provider",
  account: "token belongs to another account",
  value: "token carries no value",
  unbound: "no account to bind the token to"
};
function reject2(reason) {
  return fail("GENERIC" /* Generic */, WARM_RAW_CARRY_REJECTIONS[reason]);
}
function isUnbound2(accounts) {
  if (accounts.length === 0) return true;
  return accounts.some((account) => account.trim().length === 0);
}
function isRawCarryEnvelope(value) {
  if (!isRecordValue(value)) return false;
  const isTagged = typeof value.p === "string" && typeof value.a === "string";
  const isValue = typeof value.v === "string";
  const hasNonce = value.n === void 0 || typeof value.n === "string";
  const keyCount = Object.keys(value).length;
  return isTagged && isValue && hasNonce && (keyCount === 3 || keyCount === 4);
}
function unwrapBody2(token, maxChars) {
  if (token.length > maxChars) return reject2("size");
  if (!token.startsWith(WARM_TOKEN_PREFIX)) return reject2("prefix");
  const body = token.slice(WARM_TOKEN_PREFIX.length);
  const bytes = Buffer.from(body, "base64url");
  if (bytes.toString("base64url") !== body) return reject2("encoding");
  const text = bytes.toString("utf8");
  return succeed(text);
}
function ownerRejection(value, expected) {
  if (value.p !== expected.provider) return "provider";
  const nonce = typeof value.n === "string" ? value.n : "";
  const key = nonce.length > 0 ? expected.tagKey ?? "" : "";
  if (!accountsMatch(value.a, expected.accounts, { key, salt: nonce })) return "account";
  return false;
}
function checkEnvelope2(value, expected) {
  if (!isRawCarryEnvelope(value)) return reject2("schema");
  const mismatch = ownerRejection(value, expected);
  if (mismatch !== false) return reject2(mismatch);
  if (value.v.length === 0) return reject2("value");
  return succeed(value.v);
}
function encodeRawCarry(identity, value) {
  if (isUnbound2(identity.accounts)) return reject2("unbound");
  if (value.length === 0) return reject2("value");
  const accounts = accountsJson(identity.accounts);
  const tag = tagFields(accounts, identity.tagKey ?? "");
  const json = JSON.stringify({ p: identity.provider, ...tag, v: value });
  const token = wrapJsonText(json);
  return succeed(token);
}
function decodeRawCarry(token, expected) {
  if (isUnbound2(expected.accounts)) return reject2("unbound");
  const text = unwrapBody2(token, expected.maxChars);
  if (!isOk(text)) return text;
  const failure = reject2("json");
  const parsed = parseJsonBody(text.value, failure);
  if (!isOk(parsed)) return parsed;
  return checkEnvelope2(parsed.value, expected);
}
function isRawCarryToken(token) {
  return token.startsWith(WARM_TOKEN_PREFIX);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/FlowInitCarry.warm.ts
function warmAccounts(creds, fields) {
  return fields.map((field) => {
    const value = creds[field];
    return typeof value === "string" ? value : "";
  });
}
function warmTagKey(creds, fallback) {
  const password = typeof creds.password === "string" ? creds.password : "";
  return password !== "" ? password : fallback;
}
function boundWarmOf2(config) {
  const warm = carryWarmOf(config);
  if (warm === false || warm.provider === void 0 || warm.accountFields === void 0) {
    return false;
  }
  return warm;
}
function warmExpectation(warm, creds) {
  const accounts = warmAccounts(creds, warm.accountFields);
  const tagKey = warmTagKey(creds, warm.accountTagKey ?? "");
  return { provider: warm.provider, accounts, tagKey, maxChars: MAX_ACCESS_TOKEN_CHARS };
}
function unwrapWarmValue(config, creds, raw) {
  const warm = boundWarmOf2(config);
  if (warm === false || !isRawCarryToken(raw)) return succeed(raw);
  const expected = warmExpectation(warm, creds);
  return decodeRawCarry(raw, expected);
}
var FlowInitCarry_warm_default = unwrapWarmValue;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/FlowInitCarry.bootstrap.ts
var SHA256_PREFIX_LENGTH = 16;
var JWT_PAYLOAD_SEGMENT_INDEX = 1;
function sha256MissingFail(from) {
  return fail(
    "GENERIC" /* Generic */,
    `sha256-prefix-16 bootstrap: creds.${from} missing or empty`
  );
}
function bootstrapSha256Prefix16(from, creds) {
  const raw = creds[from];
  if (typeof raw !== "string" || raw.length === 0) return sha256MissingFail(from);
  const digest = createHash("sha256").update(raw, "utf8").digest("hex");
  const prefix = digest.slice(0, SHA256_PREFIX_LENGTH);
  return succeed(prefix);
}
function stepJsonPath(args) {
  const { acc, segment, ctx } = args;
  if (!isOk(acc)) return acc;
  const cursor = acc.value;
  if (cursor === null || typeof cursor !== "object") {
    return fail("GENERIC" /* Generic */, `jwt-claim: path '${ctx.path}' miss at '${segment}'`);
  }
  return succeed(cursor[segment]);
}
function coerceWalkedString(walked2, path5) {
  if (!isOk(walked2)) return walked2;
  if (typeof walked2.value !== "string") {
    return fail("GENERIC" /* Generic */, `jwt-claim: path '${path5}' non-string`);
  }
  return succeed(walked2.value);
}
function walkJsonPath(root, path5) {
  const segments = path5.split(".");
  const seed = succeed(root);
  const ctx = { path: path5 };
  const walked2 = segments.reduce(
    (acc, segment) => stepJsonPath({ acc, segment, ctx }),
    seed
  );
  return coerceWalkedString(walked2, path5);
}
function tryParseJwtSegment(payloadB64) {
  try {
    const decoded = Buffer.from(payloadB64, "base64url").toString("utf8");
    const parsed = JSON.parse(decoded);
    return succeed(parsed);
  } catch (error) {
    const reason = JsonParseFailure_default(error);
    return fail("GENERIC" /* Generic */, `jwt-claim: payload decode failed: ${reason}`);
  }
}
function decodeJwtPayload(jwt) {
  const segments = jwt.split(".");
  if (segments.length !== 3) {
    return fail("GENERIC" /* Generic */, "jwt-claim: JWT must have 3 segments");
  }
  const payloadB64 = segments[JWT_PAYLOAD_SEGMENT_INDEX];
  return tryParseJwtSegment(payloadB64);
}
function emptySourceOutcome(args) {
  if (args.optional) return succeed("");
  const reason = `jwt-claim bootstrap: creds.${args.from} missing or empty`;
  return fail("GENERIC" /* Generic */, reason);
}
function decodedWarmJwt(args, raw) {
  const unwrapped = FlowInitCarry_warm_default(args.config, args.creds, raw);
  if (!isOk(unwrapped)) return args.optional ? succeed("") : unwrapped;
  const decoded = decodeJwtPayload(unwrapped.value);
  if (!isOk(decoded)) return decoded;
  return walkJsonPath(decoded.value, args.claim);
}
function bootstrapJwtClaim(args) {
  const raw = args.creds[args.from];
  if (typeof raw !== "string" || raw.length === 0) return emptySourceOutcome(args);
  const decoded = decodedWarmJwt(args, raw);
  if (isOk(decoded) || !args.optional) return decoded;
  return succeed("");
}
function makeJwtClaimArgs(args) {
  const { bootstrap, creds, config } = args;
  return {
    from: bootstrap.from,
    claim: bootstrap.claim,
    optional: bootstrap.optional === true,
    creds,
    config
  };
}
function evalParameterisedBootstrap(bootstrap, creds, config) {
  if (bootstrap.kind === "sha256-prefix-16") return bootstrapSha256Prefix16(bootstrap.from, creds);
  const args = makeJwtClaimArgs({ bootstrap, creds, config });
  return bootstrapJwtClaim(args);
}
function evalBootstrap(bootstrap, creds, config) {
  if (isRandomBootstrap(bootstrap)) return evalRandomBootstrap(bootstrap);
  return evalParameterisedBootstrap(bootstrap, creds, config);
}
var FlowInitCarry_bootstrap_default = evalBootstrap;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/FlowInitCarry.seed.ts
function coerceCredsValue(raw) {
  if (raw === null) return succeed(null);
  const t = typeof raw;
  if (t === "string" || t === "number" || t === "boolean") return succeed(raw);
  return fail("GENERIC" /* Generic */, `seed value is not JSON-serialisable: ${t}`);
}
function noBootstrapFail(field) {
  return fail(
    "GENERIC" /* Generic */,
    `seedCarryFromCreds: creds.${field} absent and no bootstrap configured`
  );
}
function evalFreshSeed(entry) {
  const bootstrap = entry.bootstrap;
  if (entry.alwaysBootstrap !== true || bootstrap === void 0 || !isRandomBootstrap(bootstrap))
    return fail(
      "GENERIC" /* Generic */,
      "seedCarryFromCreds: alwaysBootstrap needs a random bootstrap"
    );
  return evalRandomBootstrap(bootstrap);
}
function evalAbsentSeed(entry, creds, config) {
  if (entry.bootstrap === void 0) return noBootstrapFail(entry.field);
  return FlowInitCarry_bootstrap_default(entry.bootstrap, creds, config);
}
function evalSeedSource(entry, creds, config) {
  if (entry.alwaysBootstrap !== void 0) return evalFreshSeed(entry);
  const coerced = coerceCredsValue(creds[entry.field]);
  if (isOk(coerced) && coerced.value !== "") return coerced;
  return evalAbsentSeed(entry, creds, config);
}
function normaliseSeedEntry(entry) {
  if (typeof entry === "string") return { field: entry };
  return entry;
}
function hasSeedValue(value) {
  return typeof value === "string" && value.length > 0;
}
function applyOneSeed(ctx) {
  const entry = normaliseSeedEntry(ctx.entry);
  if (entry.ifAbsent === true && hasSeedValue(ctx.carry[entry.field])) return succeed(ctx.carry);
  const proc = evalSeedSource(entry, ctx.creds, ctx.config);
  if (!isOk(proc)) return proc;
  ctx.carry[entry.field] = proc.value;
  return succeed(ctx.carry);
}
function reduceSeed(acc, ctx) {
  if (!isOk(acc)) return acc;
  return applyOneSeed(ctx);
}
function applySeedCarry(args) {
  const { config, creds, carry } = args;
  const entries = config.seedCarryFromCreds ?? [];
  const seed = succeed(carry);
  return entries.reduce(
    (acc, entry) => reduceSeed(acc, { entry, creds, carry, config }),
    seed
  );
}
var FlowInitCarry_seed_default = applySeedCarry;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/FlowInitCarry.build.ts
function applyAll(args) {
  const seedProc = FlowInitCarry_seed_default({ config: args.config, creds: args.creds, carry: args.carry });
  if (!isOk(seedProc)) return seedProc;
  return applyDerivedCarry({ config: args.config, creds: args.creds, carry: seedProc.value });
}
function buildInitialCarry(config, creds, initialCarry) {
  const carry = { ...initialCarry };
  return applyAll({ config, creds, carry });
}
var FlowInitCarry_build_default = buildInitialCarry;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/SmsOtpFlow.prep.ts
function prepareKeypairs(config) {
  if (config.signer === void 0) return succeed({});
  if (config.signer.algorithm === "AES-CBC-PKCS7") return succeed({});
  const ecProc = generateKeypair("ECDSA-P256");
  if (!isOk(ecProc)) return ecProc;
  const rsaProc = generateKeypair("RSA-2048");
  if (!isOk(rsaProc)) return rsaProc;
  return succeed({ ec: ecProc.value, rsa: rsaProc.value });
}
function prepareFingerprint(config, carry) {
  if (config.fingerprint === void 0) return succeed(false);
  return buildCollectionResult(config.fingerprint, config, carry);
}
function buildScopeSlots(keypairs, fp) {
  const hasKeys2 = keypairs.ec !== void 0 || keypairs.rsa !== void 0;
  const slots = {};
  if (hasKeys2) slots.keypair = keypairs;
  if (fp !== false) slots.fingerprint = fp;
  return slots;
}
function seedScope(args) {
  const slots = buildScopeSlots(args.keypairs, args.fingerprint);
  return {
    carry: { ...args.initialCarry },
    creds: args.creds,
    config: args.config,
    ...slots
  };
}
function mergeInitialCarry(baseSeed, args) {
  if (args.initialCarry === void 0) return baseSeed;
  return { ...baseSeed, ...args.initialCarry };
}
function buildSmsOtpCarry(args) {
  const baseSeed = { flowId: randomUUID() };
  const merged = mergeInitialCarry(baseSeed, args);
  return FlowInitCarry_build_default(args.config, args.creds, merged);
}
var KEYPAIR_SLOT_BY_ALGORITHM = {
  "ECDSA-P256": "ec",
  "RSA-2048": "rsa"
};
var SLOT_ENTRIES = Object.entries(KEYPAIR_SLOT_BY_ALGORITHM);
function signerSlotOf(config) {
  const signer = config.signer;
  if (signer === void 0) return false;
  if (signer.algorithm === "AES-CBC-PKCS7") return false;
  return KEYPAIR_SLOT_BY_ALGORITHM[signer.algorithm];
}
function isSlotSound(keypairs, entry) {
  const pair = keypairs[entry[1]];
  return pair === void 0 || isKeypairFor(pair, entry[0]);
}
function failInjected(reason, slot) {
  return fail("GENERIC" /* Generic */, `injected keypair ${reason}: ${slot}`);
}
function checkInjectedKeypairs(keypairs, config) {
  const bad = SLOT_ENTRIES.find((entry) => !isSlotSound(keypairs, entry));
  if (bad !== void 0) return failInjected("invalid", bad[1]);
  const slot = signerSlotOf(config);
  if (slot !== false && keypairs[slot] === void 0) return failInjected("missing", slot);
  return succeed(keypairs);
}
function resolveKeypairs(args) {
  if (args.keypairs !== void 0) return checkInjectedKeypairs(args.keypairs, args.config);
  return prepareKeypairs(args.config);
}
function prepCoreInputs(args, carry) {
  const keypairsProc = resolveKeypairs(args);
  if (!isOk(keypairsProc)) return keypairsProc;
  const fpProc = prepareFingerprint(args.config, carry);
  if (!isOk(fpProc)) return fpProc;
  return succeed({ keypairs: keypairsProc.value, fingerprint: fpProc.value });
}
function prepareSmsOtpFlow(args) {
  const credsProc = RequiredCreds_default(args.config, args.creds);
  if (!isOk(credsProc)) return credsProc;
  const carryProc = buildSmsOtpCarry(args);
  if (!isOk(carryProc)) return carryProc;
  const coreProc = prepCoreInputs(args, carryProc.value);
  if (!isOk(coreProc)) return coreProc;
  return succeed({ ...coreProc.value, initialCarry: carryProc.value });
}

// src/Scrapers/Pipeline/Strategy/Fetch/CookieJar.ts
var MAX_AGE_RE = /^-?\d+$/;
var MAX_COOKIES = 300;
function readAttribute(line, name) {
  const attributes = line.split(";").slice(1);
  const hits = attributes.filter((part) => {
    const equals = part.indexOf("=");
    return equals >= 0 && part.slice(0, equals).trim().toLowerCase() === name;
  });
  const hit = hits.at(-1);
  if (hit === void 0) return false;
  return hit.slice(hit.indexOf("=") + 1).trim();
}
function isDeletionLine(line) {
  const maxAge = readAttribute(line, "max-age");
  if (maxAge !== false && MAX_AGE_RE.test(maxAge)) return Number(maxAge) <= 0;
  const expires = readAttribute(line, "expires");
  if (expires === false) return false;
  const expiresAt = Date.parse(expires);
  return expiresAt <= Date.now();
}
function parseCookieLine(line) {
  const kv = line.split(";", 1)[0];
  const eq = kv.indexOf("=");
  if (eq <= 0) return false;
  const name = kv.slice(0, eq).trim();
  if (name.length === 0) return false;
  const value = kv.slice(eq + 1).trim();
  return { name, value, isDeletion: isDeletionLine(line) };
}
function evictOldest(jar) {
  const oldest = String(jar.keys().next().value);
  return jar.delete(oldest);
}
function storeCookie(jar, cookie) {
  if (cookie.isDeletion) return jar.delete(cookie.name);
  if (!jar.has(cookie.name) && jar.size >= MAX_COOKIES) evictOldest(jar);
  jar.set(cookie.name, cookie.value);
  return true;
}
function ingestCookies(jar, setCookieLines) {
  const parsed = setCookieLines.map(parseCookieLine).filter((cookie) => cookie !== false);
  for (const cookie of parsed) storeCookie(jar, cookie);
  return jar.size;
}
function emitCookieHeader(jar) {
  const jarEntries = jar.entries();
  const entries = Array.from(jarEntries);
  const pairs = entries.map(([name, value]) => `${name}=${value}`);
  return pairs.join("; ");
}
function bindJarAdd(jar) {
  return (lines) => ingestCookies(jar, lines);
}
function bindJarHeader(jar) {
  return () => emitCookieHeader(jar);
}
function createSimpleCookieJar() {
  const jar = /* @__PURE__ */ new Map();
  return { add: bindJarAdd(jar), header: bindJarHeader(jar) };
}

// src/Scrapers/Pipeline/Types/LogEvent.ts
var MAX_VISIBLE_TEXT_LENGTH = 30;
function maskVisibleText(text) {
  const trimmed = text.trim();
  if (activeEnvironment().piiRedactionOff) return trimmed;
  if (trimmed.length <= MAX_VISIBLE_TEXT_LENGTH) return trimmed;
  return trimmed.slice(0, MAX_VISIBLE_TEXT_LENGTH) + "...";
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Envelope/GenericEnvelopeParser.ts
var ERROR_FIELDS = ["message", "explanation", "error"];
function isReasonText(value) {
  if (typeof value !== "string") return false;
  return value.trim().length > 0;
}
function envelopeError(doc) {
  if (!isPlainObject(doc)) return false;
  const record = doc;
  const hit = ERROR_FIELDS.find((field) => isReasonText(record[field]));
  if (hit === void 0) return false;
  const value = record[hit];
  return typeof value === "string" ? value : false;
}
function reportableReason(ctx) {
  if (ctx.isBankTextOmitted) return false;
  return envelopeError(ctx.doc);
}
function missFailure(args) {
  const [name, pointer] = args.entry;
  const at = `${name} at ${pointer}`;
  const reason = reportableReason(args);
  if (reason === false) return fail("GENERIC" /* Generic */, `envelope selector miss: ${at}`);
  const masked = maskVisibleText(reason);
  return fail("GENERIC" /* Generic */, `envelope selector miss: ${at} \u2014 bank said: ${masked}`);
}
function absorbSelector(args) {
  const [name, pointer] = args.entry;
  const walked2 = walkPointer(args.doc, pointer);
  if (!isOk(walked2)) return missFailure(args);
  args.acc[name] = walked2.value;
  return succeed(args.acc);
}
function reduceStep(ctx, stepOutcome, entry) {
  if (!isOk(stepOutcome)) return stepOutcome;
  return absorbSelector({ ...ctx, acc: stepOutcome.value, entry });
}
function reduceAll(ctx, selectors) {
  const entries = Object.entries(selectors);
  const seed = succeed({});
  return entries.reduce(
    (stepOutcome, entry) => reduceStep(ctx, stepOutcome, entry),
    seed
  );
}
function extractFields(doc, selectors, isBankTextOmitted = true) {
  const ctx = { doc, isBankTextOmitted };
  return reduceAll(ctx, selectors);
}
var GenericEnvelopeParser_default = extractFields;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.failIfPresent.ts
function isErrorValue(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object" && value !== null) return Object.keys(value).length > 0;
  return Boolean(value);
}
function isErrorAt(resp, pointer) {
  const walked2 = walkPointer(resp, pointer);
  return isOk(walked2) && isErrorValue(walked2.value);
}
function asCode(value) {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}
function codeAt(resp, pointer) {
  const walked2 = walkPointer(resp, pointer);
  return isOk(walked2) ? asCode(walked2.value) : "";
}
function firstCode(resp, pointers) {
  const codes = pointers.map((pointer) => codeAt(resp, pointer));
  return codes.find((code) => code !== "") ?? "";
}
function mappedType(map, code) {
  if (map === false) return false;
  if (!Object.hasOwn(map, code)) return false;
  return map[code];
}
function bankErrorOf(step, resp) {
  const code = resp === void 0 ? "" : firstCode(resp, step.bankErrorCodePointers ?? []);
  const mapped = code === "" ? false : mappedType(step.bankErrorTypeByCode ?? false, code);
  const errorType = mapped === false ? step.bankErrorType ?? "GENERIC" /* Generic */ : mapped;
  return fail(errorType, `${step.name} bank error`);
}
function guardBankError(step, resp) {
  const pointers = step.failIfPresent ?? [];
  const isBankError = pointers.some((pointer) => isErrorAt(resp, pointer));
  if (!isBankError) return succeed(true);
  return bankErrorOf(step, resp);
}

// src/Scrapers/Pipeline/Types/Domain/FetchPolicy.ts
var FORM_BODY_ENCODINGS = [
  "form",
  "form-utf8",
  "form-text-utf8",
  "form-latin1"
];
var REDIRECT_REFUSED_REASON = "redirect refused";
var DOCUMENT_UNVERIFIED_REASON = "document unverified";
var TEXT_TOO_LONG_REASON = "text too long";
var LATIN1_UNENCODABLE_REASON = "form-latin1 unencodable";
var TEXT_BODY_REFUSED_REASON = "text body not a string";
var MEDIA_TYPE_REFUSED_REASON = "unexpected media type";
var BODY_NOT_UTF8_REASON = "body not utf-8";
var RESPONSE_BYTE_LIMIT_REASON = "response exceeds integrity byte limit";
var RESPONSE_DIGEST_MISMATCH_REASON = "response integrity digest mismatch";
var RESPONSE_INTEGRITY_INVALID_REASON = "invalid response integrity";
var RESPONSE_INTEGRITY_UNSUPPORTED_REASON = "response integrity unsupported";

// src/Scrapers/Pipeline/Strategy/Fetch/JsonBody.ts
function serializeJsonBody(body) {
  const text = JSON.stringify(body);
  const bytes = Buffer.from(text, "utf8");
  return { text, bytes };
}
var JsonBody_default = serializeJsonBody;

// src/Scrapers/Pipeline/Strategy/Fetch/Latin1Form.ts
var LATIN1_MAX = 255;
var UNRESERVED = /^[\w.*-]$/;
function firstCodePoint(char) {
  const point = char.codePointAt(0);
  if (point === void 0) throw new TypeError("Expected nonempty form character");
  return point;
}
function encodeChar(char) {
  if (char === " ") return "+";
  if (UNRESERVED.test(char)) return char;
  const hex = firstCodePoint(char).toString(16).toUpperCase();
  return `%${hex.padStart(2, "0")}`;
}
function isLatin1(text) {
  return Array.from(text).every((char) => firstCodePoint(char) <= LATIN1_MAX);
}
function encodeText(text) {
  return Array.from(text, encodeChar).join("");
}
function encodePair(pair) {
  const [name, value] = pair;
  const encodedName = encodeText(name);
  const encodedValue = encodeText(value);
  return `${encodedName}=${encodedValue}`;
}
function encodeLatin1Form(pairs) {
  const texts = pairs.flat();
  if (!texts.every(isLatin1)) return fail("GENERIC" /* Generic */, LATIN1_UNENCODABLE_REASON);
  const fields = pairs.map(encodePair);
  const body = fields.join("&");
  return succeed(body);
}
var Latin1Form_default = encodeLatin1Form;

// src/Scrapers/Pipeline/Strategy/Fetch/PostBody.ts
var FORM_CONTENT_TYPE = "application/x-www-form-urlencoded";
var UTF8_FORM_CONTENT_TYPE = `${FORM_CONTENT_TYPE};charset=UTF-8`;
var TEXT_FORM_CONTENT_TYPE = "text/plain;charset=UTF-8";
var LATIN1_CONTENT_TYPE = `${FORM_CONTENT_TYPE}; charset=ISO-8859-1`;
function writeJson(data) {
  const serialized = JsonBody_default(data);
  return succeed({ body: serialized.text });
}
function isFormScalar(value) {
  if (typeof value === "string" || typeof value === "boolean") return true;
  return typeof value === "number" && Number.isFinite(value);
}
function isFlatFormBody(data) {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return false;
  return Object.values(data).every(isFormScalar);
}
function formText(value) {
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}
function formPairs(data) {
  return Object.entries(data).map(([key, value]) => [key, formText(value)]);
}
function formWriter(contentType) {
  return (data) => {
    if (!isFlatFormBody(data)) return fail("GENERIC" /* Generic */, "form body not flat");
    const body = new URLSearchParams(formPairs(data)).toString();
    return succeed({ body, contentType });
  };
}
function writeLatin1Form(data) {
  if (!isFlatFormBody(data)) return fail("GENERIC" /* Generic */, "form body not flat");
  const pairs = formPairs(data);
  const encoded = Latin1Form_default(pairs);
  if (!isOk(encoded)) return encoded;
  return succeed({ body: encoded.value, contentType: LATIN1_CONTENT_TYPE });
}
function isTextRecord(data) {
  if (Array.isArray(data)) return false;
  const keys = Object.keys(data);
  return keys.length === 1 && typeof data.text === "string";
}
function writeText(data) {
  if (!isTextRecord(data)) return fail("GENERIC" /* Generic */, TEXT_BODY_REFUSED_REASON);
  return succeed({ body: data.text, contentType: false });
}
var BODY_WRITERS = {
  json: writeJson,
  form: formWriter(FORM_CONTENT_TYPE),
  "form-utf8": formWriter(UTF8_FORM_CONTENT_TYPE),
  "form-text-utf8": formWriter(TEXT_FORM_CONTENT_TYPE),
  "form-latin1": writeLatin1Form,
  text: writeText
};
function writePostBody(data, encoding = "json") {
  return BODY_WRITERS[encoding](data);
}
function withoutContentType(headers) {
  const kept = Object.entries(headers).filter(([name]) => {
    return name.toLowerCase() !== "content-type";
  });
  return Object.fromEntries(kept);
}
function withBodyContentType(headers, written) {
  if (written.contentType === void 0) return headers;
  const rest = withoutContentType(headers);
  if (written.contentType === false) return rest;
  return { ...rest, "content-type": written.contentType };
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.form.ts
function guardFormBody(step, prepared) {
  if (!FORM_BODY_ENCODINGS.includes(step.encoding ?? "json")) return succeed(prepared);
  if (isFlatFormBody(prepared.body)) return succeed(prepared);
  return fail("GENERIC" /* Generic */, `${step.name} form body not flat`);
}
var RunStep_form_default = guardFormBody;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Crypto/EnvelopeWire.ts
var CIPHER = "aes-256-cbc";
var IV_BYTES = 16;
var MAX_BASE64_CHARS = 4194304;
var MAX_HEADERS = 16;
function isJsonRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function canonicalBytes(value) {
  if (typeof value !== "string" || value.length === 0) return false;
  if (value.length > MAX_BASE64_CHARS) return false;
  const bytes = Buffer.from(value, "base64");
  if (bytes.toString("base64") !== value) return false;
  return bytes;
}
function isHeaderList(headers) {
  if (headers.length > MAX_HEADERS) return false;
  return headers.every(isJsonRecord);
}
function headerList(envelope) {
  const headers = envelope.headers;
  if (!Array.isArray(headers)) return false;
  const list = headers;
  if (!isHeaderList(list)) return false;
  return list;
}
function headersOfType(headers, type) {
  return headers.filter((header) => header.type === type);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Crypto/EnvelopeCodec.ts
var KEY_BYTES = 32;
var MAX_SESSION_ID_CHARS = 512;
function isSessionId(id) {
  return typeof id === "string" && id.length > 0 && id.length <= MAX_SESSION_ID_CHARS;
}
function toSession(keyText, id) {
  const key = canonicalBytes(keyText);
  if (key === false || key.length !== KEY_BYTES) return false;
  if (!isSessionId(id)) return false;
  return { key, id };
}
function sealPart(value, session, iv) {
  const cipher = createCipheriv(CIPHER, session.key, iv);
  const text = JSON.stringify(value);
  const head = cipher.update(text, "utf8");
  const tail = cipher.final();
  return Buffer.concat([head, tail]).toString("base64");
}
function sealInput(body) {
  if (!isJsonRecord(body) || Object.keys(body).length !== 2) return false;
  const headers = headerList(body);
  if (headers === false || !isJsonRecord(body.data)) return false;
  return { headers, data: body.data };
}
function sealedOf(session, input, iv) {
  const ivText = iv.toString("base64");
  const header = { type: "encryption", iv: ivText, crypto_session_id: session.id };
  const encHeaders = input.headers.map((part) => sealPart(part, session, iv));
  const data = sealPart(input.data, session, iv);
  return { headers: [header], enc_headers: encHeaders, data };
}
function sealEnvelopeWithIv(session, body, iv) {
  const input = sealInput(body);
  if (input === false) return fail("GENERIC" /* Generic */, "envelope body invalid");
  const sealed2 = sealedOf(session, input, iv);
  return succeed(sealed2);
}
function sealEnvelope(session, body) {
  const iv = randomBytes(IV_BYTES);
  return sealEnvelopeWithIv(session, body, iv);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Crypto/EnvelopeCodec.exchange.ts
var CURVE = "secp256k1";
var PRIVATE_KEY_BYTES = 32;
var SCHEME = 2;
var POINT_FORMS = [
  { bytes: 65, leads: [4] },
  { bytes: 33, leads: [2, 3] }
];
function ecdhOf(scalar) {
  try {
    const ecdh = createECDH(CURVE);
    ecdh.setPrivateKey(scalar);
    return ecdh;
  } catch {
    return false;
  }
}
function toExchangeKey(privateText) {
  const scalar = canonicalBytes(privateText);
  if (scalar === false || scalar.length !== PRIVATE_KEY_BYTES) return false;
  return ecdhOf(scalar);
}
function exchangeOf(headers) {
  const matches = headersOfType(headers, "key_exchange");
  if (matches.length !== 1) return false;
  const [header] = matches;
  if (header.scheme !== SCHEME || !isSessionId(header.crypto_session_id)) return false;
  return { y: header.y, id: header.crypto_session_id };
}
function keyExchangeOf(answer) {
  if (!isJsonRecord(answer)) return false;
  const headers = headerList(answer);
  if (headers === false) return false;
  return exchangeOf(headers);
}
function serverPoint(y) {
  const point = canonicalBytes(y);
  if (point === false) return false;
  const [lead] = point;
  const isForm = POINT_FORMS.some(
    (form) => form.bytes === point.length && form.leads.includes(lead)
  );
  return isForm ? point : false;
}
function sessionKey(ecdh, point) {
  try {
    const secret = ecdh.computeSecret(point);
    return createHash("sha256").update(secret).digest();
  } catch {
    return false;
  }
}
function deriveSession(ecdh, answer) {
  const exchange = keyExchangeOf(answer);
  if (exchange === false) return false;
  const point = serverPoint(exchange.y);
  if (point === false) return false;
  const key = sessionKey(ecdh, point);
  if (key === false) return false;
  return { key, id: exchange.id };
}
function exchangeSession(ecdh, answer) {
  const session = deriveSession(ecdh, answer);
  if (session === false) return fail("GENERIC" /* Generic */, "envelope invalid");
  return succeed(session);
}
var BLOCK_BYTES = 16;
var STRICT_UTF8 = new TextDecoder("utf-8", { fatal: true });
var ENVELOPE_INVALID = "envelope invalid";
function hasNoEncHeaders(answer) {
  if (!Object.hasOwn(answer, "enc_headers")) return true;
  const encHeaders = answer.enc_headers;
  return Array.isArray(encHeaders) && encHeaders.length === 0;
}
function namesSession(header, sessionId) {
  if (!Object.hasOwn(header, "crypto_session_id")) return true;
  return header.crypto_session_id === sessionId;
}
function encryptionHeaderOf(answer, sessionId) {
  const headers = headerList(answer);
  if (headers === false) return false;
  const matches = headersOfType(headers, "encryption");
  if (matches.length !== 1 || !namesSession(matches[0], sessionId)) return false;
  return matches[0];
}
function ivOf(header) {
  const iv = canonicalBytes(header.iv);
  if (iv === false || iv.length !== IV_BYTES) return false;
  return iv;
}
function cipherOf(answer) {
  const cipher = canonicalBytes(answer.data);
  if (cipher === false || cipher.length % BLOCK_BYTES !== 0) return false;
  return cipher;
}
function sealedPartsOf(answer, sessionId) {
  if (!hasNoEncHeaders(answer)) return false;
  const header = encryptionHeaderOf(answer, sessionId);
  if (header === false) return false;
  const iv = ivOf(header);
  const cipher = cipherOf(answer);
  if (iv === false || cipher === false) return false;
  return { iv, cipher };
}
function decipherBytes(session, parts) {
  const decipher = createDecipheriv(CIPHER, session.key, parts.iv);
  const head = decipher.update(parts.cipher);
  const tail = decipher.final();
  return Buffer.concat([head, tail]);
}
function parseRecord(clear) {
  const text = STRICT_UTF8.decode(clear);
  const parsed = JSON.parse(text);
  if (!isJsonRecord(parsed)) return false;
  return parsed;
}
function openRecord(session, answer) {
  const parts = sealedPartsOf(answer, session.id);
  if (parts === false) return false;
  try {
    const clear = decipherBytes(session, parts);
    return parseRecord(clear);
  } catch {
    return false;
  }
}
function openEnvelope(session, answer) {
  if (!isJsonRecord(answer)) return fail("GENERIC" /* Generic */, ENVELOPE_INVALID);
  const data = openRecord(session, answer);
  if (data === false) return fail("GENERIC" /* Generic */, ENVELOPE_INVALID);
  return succeed({ headers: answer.headers, data });
}
var EnvelopeCodec_open_default = openEnvelope;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Signing/RunStep.codec.open.ts
var LOG3 = getDebug(import.meta.url);
var KEY_INVALID = "envelope key invalid";
function stepFail(step, reason) {
  return fail("GENERIC" /* Generic */, `${step.name} ${reason}`);
}
function hasBankErrorCode(value) {
  if (!isJsonRecord(value)) return false;
  const code = value.error_code;
  return typeof code === "number" && code !== 0;
}
function logOpened(bundle, data) {
  const dataKeyCount = isJsonRecord(data) ? Object.keys(data).length : 0;
  LOG3.debug({ ...bundle.baseCtx, dataKeyCount, message: "[runStep] envelope opened" });
  return true;
}
function screenOpened(bundle, opened) {
  if (hasBankErrorCode(opened.data)) return bankErrorOf(bundle.fireScope.step, opened);
  logOpened(bundle, opened.data);
  return succeed({ bundle, answer: opened });
}
function openForStep(bundle, session, resp) {
  const opened = EnvelopeCodec_open_default(session, resp);
  if (!isOk(opened)) return stepFail(bundle.fireScope.step, opened.errorMessage);
  return screenOpened(bundle, opened.value);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Signing/RunStep.codec.exchange.ts
var ENVELOPE_INVALID2 = "envelope invalid";
function isRecord3(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isExchangeHeader(value) {
  return isRecord3(value) && value.type === "key_exchange";
}
function uniqueExchangeHeader(headers) {
  const index = headers.findIndex(isExchangeHeader);
  const header = headers[index];
  if (!isExchangeHeader(header)) return false;
  if (headers.some((entry, pos) => pos > index && isExchangeHeader(entry))) return false;
  return header;
}
function matchesExchangeField(value, field, expected) {
  if (!isRecord3(value) || !Array.isArray(value.headers)) return false;
  const header = uniqueExchangeHeader(value.headers);
  return header !== false && header[field] === expected;
}
function hasBoundExchange(codec, scope, binding) {
  if (codec.echoRef === void 0) return true;
  const expected = resolveRefText(codec.echoRef, scope);
  if (expected === false || expected.length === 0) return false;
  return matchesExchangeField(binding.value, binding.field, expected);
}
function exchangeKeyOf(codec, scope) {
  const privateText = resolveRefText(codec.privateRef, scope);
  if (privateText === false) return false;
  return toExchangeKey(privateText);
}
function checkExchangeKey(codec, prepared) {
  const ecdh = exchangeKeyOf(codec, prepared.scope);
  const binding = { value: prepared.body, field: "y" };
  const isValid = ecdh !== false && hasBoundExchange(codec, prepared.scope, binding);
  return isValid ? succeed(prepared) : fail("GENERIC" /* Generic */, KEY_INVALID);
}
function sessionFor(codec, scope, resp) {
  const ecdh = exchangeKeyOf(codec, scope);
  if (ecdh === false) return fail("GENERIC" /* Generic */, KEY_INVALID);
  const isBound2 = hasBoundExchange(codec, scope, { value: resp, field: "echo_y" });
  return isBound2 ? exchangeSession(ecdh, resp) : fail("GENERIC" /* Generic */, ENVELOPE_INVALID2);
}
function carrySession(bundle, codec, session) {
  const keyText = session.key.toString("base64");
  const slots = { [codec.keyInto]: keyText, [codec.sessionInto]: session.id };
  const carry = { ...bundle.preparedScope.carry, ...slots };
  return { ...bundle, preparedScope: { ...bundle.preparedScope, carry } };
}
function openExchangeAnswer(bundle, codec, resp) {
  const session = sessionFor(codec, bundle.preparedScope, resp);
  if (!isOk(session)) return stepFail(bundle.fireScope.step, session.errorMessage);
  const carried = carrySession(bundle, codec, session.value);
  return openForStep(carried, session.value, resp);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Signing/RunStep.codec.sealed.ts
function sessionOf2(codec, scope) {
  const keyText = resolveRefText(codec.keyRef, scope);
  const id = resolveRefText(codec.sessionRef, scope);
  if (keyText === false || id === false) return false;
  return toSession(keyText, id);
}
function sealSealedBody(codec, prepared) {
  const session = sessionOf2(codec, prepared.scope);
  if (session === false) return fail("GENERIC" /* Generic */, KEY_INVALID);
  const sealed2 = sealEnvelope(session, prepared.body);
  if (!isOk(sealed2)) return sealed2;
  return succeed({ body: sealed2.value, scope: prepared.scope });
}
function openSealedAnswer(bundle, codec, resp) {
  const session = sessionOf2(codec, bundle.preparedScope);
  if (session === false) return stepFail(bundle.fireScope.step, KEY_INVALID);
  return openForStep(bundle, session, resp);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Signing/RunStep.codec.ts
var CODEC_MODES = {
  sealed: { seal: sealSealedBody, open: openSealedAnswer },
  exchange: { seal: checkExchangeKey, open: openExchangeAnswer }
};
function modeOf(codec) {
  const mode = codec.mode;
  return CODEC_MODES[mode];
}
function sealStepBody(step, prepared) {
  const codec = step.codec;
  if (codec === void 0) return succeed(prepared);
  const sealed2 = modeOf(codec).seal(codec, prepared);
  if (isOk(sealed2)) return sealed2;
  return stepFail(step, sealed2.errorMessage);
}
function sealGuardedBody(step, prepared) {
  const guarded = RunStep_form_default(step, prepared);
  if (!isOk(guarded)) return guarded;
  return sealStepBody(step, guarded.value);
}
function openStepAnswer(bundle, resp) {
  const codec = bundle.fireScope.step.codec;
  if (codec === void 0) return succeed({ bundle, answer: resp });
  if (hasBankErrorCode(resp)) return bankErrorOf(bundle.fireScope.step, resp);
  return modeOf(codec).open(bundle, codec, resp);
}
function openGuardedAnswer(bundle, resp) {
  const opened = openStepAnswer(bundle, resp);
  if (!isOk(opened)) return opened;
  const guarded = guardBankError(bundle.fireScope.step, opened.value.answer);
  if (!isOk(guarded)) return guarded;
  return opened;
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/HtmlTags.attrs.ts
var ATTR_VALUE = /\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/uy;
var ENTITY = /&(?:amp|lt|gt|quot|#\d{1,8}|#[xX][\dA-Fa-f]{1,8});/gu;
var NAMED_ENTITIES = /* @__PURE__ */ new Map([
  ["&amp;", "&"],
  ["&lt;", "<"],
  ["&gt;", ">"],
  ["&quot;", '"']
]);
var MAX_CODE_POINT = 1114111;
var SURROGATE_FIRST = 55296;
var SURROGATE_LAST = 57343;
var REPLACEMENT = "\uFFFD";
function codePointOf(entity) {
  const digits = entity.slice(2, -1);
  const isHex = digits.startsWith("x") || digits.startsWith("X");
  if (!isHex) return Number.parseInt(digits, 10);
  const hexDigits = digits.slice(1);
  return Number.parseInt(hexDigits, 16);
}
function charOf(code) {
  const isSurrogate = code >= SURROGATE_FIRST && code <= SURROGATE_LAST;
  if (code === 0 || code > MAX_CODE_POINT || isSurrogate) return REPLACEMENT;
  return String.fromCodePoint(code);
}
function decodeEntity(entity) {
  const named = NAMED_ENTITIES.get(entity);
  if (named !== void 0) return named;
  const code = codePointOf(entity);
  return charOf(code);
}
function decodeAttrValue(found) {
  const raw = found.at(1) ?? found.at(2) ?? found.at(3);
  if (raw === void 0) throw new TypeError("attribute assignment missing value");
  return raw.replaceAll(ENTITY, decodeEntity);
}
function readAttr(text, found) {
  const after = found.index + found[0].length;
  ATTR_VALUE.lastIndex = after;
  const matched = ATTR_VALUE.exec(text);
  const name = found[0].toLowerCase();
  const value = matched === null ? true : decodeAttrValue(matched);
  const end = matched === null ? after : ATTR_VALUE.lastIndex;
  return [name, value, end];
}
function attrsOf(text) {
  const attrs = /* @__PURE__ */ new Map();
  const names = /[^\s/>="']+/gu;
  for (let found = names.exec(text); found !== null; found = names.exec(text)) {
    const [name, value, end] = readAttr(text, found);
    attrs.set(name, value);
    names.lastIndex = end;
  }
  return attrs;
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/HtmlTags.ts
var RAW_TEXT_CLOSERS = /* @__PURE__ */ new Map([
  ["script", String.raw`<\/script[\s/>]`],
  ["style", String.raw`<\/style[\s/>]`]
]);
var TAG_END = String.raw`=\s*["']|>`;
var NAME_END = /[\s/]/u;
var NO_ATTRS = /* @__PURE__ */ new Map();
function skipTo(closer, opener) {
  return (html, at) => {
    const end = html.indexOf(closer, at + opener);
    return end < 0 ? false : { tags: [], next: end + closer.length };
  };
}
function nameLengthOf(text) {
  const length = text.search(NAME_END);
  return length < 0 ? text.length : length;
}
function readEndTag(html, at) {
  const end = html.indexOf(">", at + 2);
  if (end < 0) return false;
  const text = html.slice(at + 2, end);
  const nameLength = nameLengthOf(text);
  const name = text.slice(0, nameLength).toLowerCase();
  return { tags: [{ kind: "end", name, attrs: NO_ATTRS }], next: end + 1 };
}
function afterQuote(html, found) {
  const quote = found[0].slice(-1);
  const close2 = html.indexOf(quote, found.index + found[0].length);
  return close2 < 0 ? html.length : close2 + 1;
}
function startTagEnd(html, from) {
  const search = new RegExp(TAG_END, "gu");
  search.lastIndex = from;
  let found = search.exec(html);
  for (; found !== null && found[0] !== ">"; found = search.exec(html)) {
    search.lastIndex = afterQuote(html, found);
  }
  return found === null ? -1 : found.index;
}
function rawTextEnd(html, name, from) {
  const closer = RAW_TEXT_CLOSERS.get(name);
  if (closer === void 0) return from;
  const search = new RegExp(closer, "giu");
  search.lastIndex = from;
  const found = search.exec(html);
  return found === null ? html.length : found.index;
}
function readStartTag(html, at) {
  const end = startTagEnd(html, at + 1);
  if (end < 0) return false;
  const text = html.slice(at + 1, end);
  const nameLength = nameLengthOf(text);
  const name = text.slice(0, nameLength).toLowerCase();
  const attrsText = text.slice(nameLength);
  const attrs = attrsOf(attrsText);
  return { tags: [{ kind: "start", name, attrs }], next: rawTextEnd(html, name, end + 1) };
}
var MARKUP_KINDS = [
  { opens: /^<!--/u, read: skipTo("-->", 4) },
  { opens: /^<[!?]/u, read: skipTo(">", 2) },
  { opens: /^<\/[a-z]/iu, read: readEndTag },
  { opens: /^<[a-z]/iu, read: readStartTag }
];
function readAt(html, from) {
  const at = html.indexOf("<", from);
  if (at < 0) return false;
  const head = html.slice(at, at + 4);
  const kind = MARKUP_KINDS.find((markup) => markup.opens.test(head));
  if (kind === void 0) return { tags: [], next: at + 1 };
  return kind.read(html, at);
}
function scanHtmlTags(html) {
  const tags = [];
  for (let read = readAt(html, 0); read !== false; read = readAt(html, read.next)) {
    tags.push(...read.tags);
  }
  return tags;
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.formFields.ts
var FORM_FIELD_NAME = /^[\w-]{1,100}$/u;
var MAX_VALUE_CHARS = 32768;
function isField(input) {
  const name = input.get("name");
  return typeof name === "string" && name !== "" && !input.has("disabled");
}
function isHidden(input) {
  const type = input.get("type");
  return typeof type === "string" && type.toLowerCase() === "hidden";
}
function fieldOf(input) {
  const nameAttr = input.get("name");
  const name = String(nameAttr);
  return [name, input.get("value") ?? ""];
}
function isSoundField(field) {
  const [name, value] = field;
  if (!FORM_FIELD_NAME.test(name) || typeof value !== "string") return false;
  return value.length <= MAX_VALUE_CHARS;
}
function isSoundSet(capture, names) {
  const count = names.length;
  if (count < capture.minFields || count > capture.maxFields) return false;
  if (new Set(names).size !== count) return false;
  const hasRequired = capture.required.every((name) => names.includes(name));
  return hasRequired && !capture.forbidden.some((name) => names.includes(name));
}
function soundRecordOf(capture, fields) {
  const sound = fields.filter(isSoundField);
  const names = sound.map(([name]) => name);
  if (sound.length !== fields.length || !isSoundSet(capture, names)) return "fields invalid";
  return Object.fromEntries(sound);
}
function formFieldsOf(capture, inputs) {
  const fields = inputs.filter(isField);
  if (!fields.every(isHidden)) return "field not hidden";
  const read = fields.map(fieldOf);
  return soundRecordOf(capture, read);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.textCapture.diagnostics.ts
var LOG4 = getDebug(import.meta.url);
var TAG_NAMES = ["html", "title", "form", "input", "script", "iframe"];
var TAG_PATTERN = /<(html|title|form|input|script|iframe)(?=[\s/>])/gi;
function tagCounts(text) {
  const entries = TAG_NAMES.map((name) => [name, 0]);
  const counts = Object.fromEntries(entries);
  for (const match of text.matchAll(TAG_PATTERN)) {
    const name = match[1].toLowerCase();
    counts[name] += 1;
  }
  return counts;
}
function logCaptureRefusal(input, slot, reason) {
  const descriptor = {
    stepName: input.stepName,
    textLength: input.text.length,
    tagCounts: tagCounts(input.text)
  };
  LOG4.debug({ ...descriptor, slot, reason, message: "[textCapture] refused" });
  return true;
}
var RunStep_textCapture_diagnostics_default = logCaptureRefusal;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.textCapture.ts
function captureSlotsOf(step) {
  const entries = Object.entries(step.textCaptures ?? {});
  const carried = entries.filter(([, capture]) => capture.absent !== true);
  return carried.map(([slot]) => slot);
}
function answerText(resp) {
  if (typeof resp !== "object" || resp === null || Array.isArray(resp)) return "";
  const text = resp.text;
  return typeof text === "string" ? text : "";
}
function firstTwoMatches(text, pattern) {
  const search = new RegExp(pattern, "g");
  const first = search.exec(text);
  if (first === null) return [];
  if (first[0] === "") search.lastIndex += 1;
  const second = search.exec(text);
  return second === null ? [first] : [first, second];
}
function refuse(input, slot, reason) {
  RunStep_textCapture_diagnostics_default(input, slot, reason);
  return fail("GENERIC" /* Generic */, `${input.stepName} capture ${slot} ${reason}`);
}
function guardAbsent(input, slot, found) {
  if (found.length === 0) return succeed({});
  return refuse(input, slot, "present");
}
function captureOne(input, entry) {
  const [slot, capture] = entry;
  const found = firstTwoMatches(input.text, capture.pattern);
  if (capture.absent === true) return guardAbsent(input, slot, found);
  if (found.length > 1) return refuse(input, slot, "ambiguous");
  const value = found.at(0)?.[capture.group];
  if (value === void 0) return refuse(input, slot, "missing");
  return succeed({ [slot]: value });
}
function isRefused(verdict) {
  return !isOk(verdict);
}
function captureText(step, resp) {
  const entries = Object.entries(step.textCaptures ?? {});
  const input = { stepName: step.name, text: answerText(resp) };
  const verdicts = entries.map((entry) => captureOne(input, entry));
  const refused2 = verdicts.find(isRefused);
  if (refused2) return refused2;
  const slots = verdicts.filter(isOk).map((verdict) => verdict.value);
  const captured = slots.reduce((carry, slot) => ({ ...carry, ...slot }), {});
  return succeed(captured);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.formCapture.ts
function refuse2(step, reason) {
  return fail("GENERIC" /* Generic */, `${step.name} form ${reason}`);
}
function ownerAt(tag, index, open) {
  if (tag.name !== "form") return open;
  return tag.kind === "start" ? index : -1;
}
function pageFormsOf(html) {
  const tags = scanHtmlTags(html);
  const owners = [];
  for (let index = 0, open = -1; index < tags.length; index += 1) {
    open = ownerAt(tags[index], index, open);
    owners.push(open);
  }
  return { tags, owners };
}
function startsForm(tag, form) {
  if (tag.kind !== "start" || tag.name !== "form") return false;
  return tag.attrs.get("id") === form || tag.attrs.get("name") === form;
}
function postsTo(form, target) {
  const method = form.get("method");
  const action = form.get("action");
  if (typeof method !== "string" || method.toLowerCase() !== "post") return false;
  if (typeof action !== "string" || !URL.canParse(action, target.stepUrl)) return false;
  return new URL(action, target.stepUrl).href === target.capture.action;
}
function inputsOf(page, form) {
  const inForm = page.tags.filter((_, index) => page.owners[index] === form);
  const inputs = inForm.filter((tag) => tag.kind === "start" && tag.name === "input");
  return inputs.map((tag) => tag.attrs);
}
function namedFormOf(page, form) {
  const indexes = page.tags.map((tag, index) => startsForm(tag, form) ? index : -1);
  const starts = indexes.filter((index) => index >= 0);
  if (starts.length > 1) return "ambiguous";
  return starts.at(0) ?? "missing";
}
function formInputsOf(target, html) {
  const { step, capture } = target;
  const page = pageFormsOf(html);
  const form = namedFormOf(page, capture.form);
  if (typeof form === "string") return refuse2(step, `${capture.form} ${form}`);
  if (!postsTo(page.tags[form].attrs, target)) return refuse2(step, "action refused");
  const inputs = inputsOf(page, form);
  return succeed(inputs);
}
function captureFormOf(target, html) {
  const inputs = formInputsOf(target, html);
  if (!isOk(inputs)) return inputs;
  const fields = formFieldsOf(target.capture, inputs.value);
  if (typeof fields === "string") return refuse2(target.step, fields);
  return succeed({ [target.capture.into]: fields });
}
function captureForm(args, resp, answerUrl) {
  const { step } = args;
  if (step.formCapture === void 0) return succeed({});
  const target = { step, capture: step.formCapture, stepUrl: answerUrl };
  const html = answerText(resp);
  return captureFormOf(target, html);
}
var RunStep_formCapture_default = captureForm;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.locationScriptLexer.ts
var LINE_BREAK = /[\n\r\u2028\u2029]/;
var JS_ESCAPE = /\\([\s\S])/g;
var PLAIN_ESCAPES = /* @__PURE__ */ new Set(["/", "\\", "'", '"']);
var QUOTED_KINDS = /* @__PURE__ */ new Set(["string", "template"]);
var PUNCT_RULE = { starts: /[\s\S]/y, whole: /[\s\S]/y, kind: "punct" };
var SCAN_RULES = [
  { starts: /\s/y, whole: /\s+/y, kind: "trivia" },
  { starts: /\/\//y, whole: /\/\/[^\n\r\u2028\u2029]*/y, kind: "trivia" },
  { starts: /\/\*/y, whole: /\/\*[\s\S]*?\*\//y, kind: "trivia" },
  { starts: /'/y, whole: /'(?:[^'\\\n\r]|\\[\s\S])*'/y, kind: "string" },
  { starts: /"/y, whole: /"(?:[^"\\\n\r]|\\[\s\S])*"/y, kind: "string" },
  { starts: /`/y, whole: /`(?:[^`\\$]|\\[\s\S]|\$(?!\{))*`/y, kind: "template" },
  { starts: /[a-z_$]/iy, whole: /[a-z_$][\w$]*/iy, kind: "name" },
  { starts: /\d/y, whole: /\d[\w.]*/y, kind: "number" }
];
function stickyEnd(pattern, source, at) {
  pattern.lastIndex = at;
  const match = pattern.exec(source);
  return match === null ? -1 : at + match[0].length;
}
function ruleAt(source, at) {
  const found = SCAN_RULES.find((rule) => stickyEnd(rule.starts, source, at) >= 0);
  return found ?? PUNCT_RULE;
}
function keepTrivia(cursor, lexeme) {
  cursor.isLineStart ||= LINE_BREAK.test(lexeme);
  return true;
}
function keepLexeme(cursor, kind, lexeme) {
  if (kind === "trivia") return keepTrivia(cursor, lexeme);
  const text = QUOTED_KINDS.has(kind) ? lexeme.slice(1, -1) : lexeme;
  cursor.tokens.push({ kind, text, isLineStart: cursor.isLineStart });
  cursor.isLineStart = false;
  return true;
}
function lexStep(cursor, source) {
  const rule = ruleAt(source, cursor.at);
  const end = stickyEnd(rule.whole, source, cursor.at);
  cursor.isRefused = end < 0;
  if (cursor.isRefused) return false;
  const lexeme = source.slice(cursor.at, end);
  cursor.at = end;
  return keepLexeme(cursor, rule.kind, lexeme);
}
function tokenizeScript(source) {
  const cursor = { at: 0, isLineStart: true, isRefused: false, tokens: [] };
  while (!cursor.isRefused && cursor.at < source.length) lexStep(cursor, source);
  return !cursor.isRefused && cursor.tokens;
}
function decodeJsString(raw) {
  const escapes = [...raw.matchAll(JS_ESCAPE)];
  if (!escapes.every((found) => PLAIN_ESCAPES.has(found[1]))) return false;
  return raw.replaceAll(JS_ESCAPE, "$1");
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.locationScriptCursor.ts
var MAX_IF_DEPTH = 4;
var END_TOKEN = { kind: "end", text: "", isLineStart: true };
function tokenAt(walk2, offset = 0) {
  return walk2.tokens.at(walk2.at + offset) ?? END_TOKEN;
}
function isEndAt(walk2) {
  const token = tokenAt(walk2);
  return token.kind === "end";
}
function isPunctAt(walk2, text) {
  const token = tokenAt(walk2);
  return token.kind === "punct" && token.text === text;
}
function isNameAt(walk2, text) {
  const token = tokenAt(walk2);
  return token.kind === "name" && token.text === text;
}
function takePunct(walk2, text) {
  if (!isPunctAt(walk2, text)) return false;
  walk2.at += 1;
  return true;
}
function takeName(walk2, text) {
  if (!isNameAt(walk2, text)) return false;
  walk2.at += 1;
  return true;
}
function takeToken(walk2, kind) {
  const token = tokenAt(walk2);
  if (token.kind !== kind) return false;
  walk2.at += 1;
  return token;
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.locationScriptCondition.ts
var MARKER_SLOT = "";
var CONDITION = [
  "(",
  "navigator",
  ".",
  "userAgent",
  ".",
  "indexOf",
  "(",
  MARKER_SLOT,
  ")",
  ">",
  "-",
  "1",
  ")"
];
var MARKER_AT = CONDITION.indexOf(MARKER_SLOT);
var MAX_MARKER_CHARS = 64;
function fitsSlot(walk2, slot, offset) {
  const token = tokenAt(walk2, offset);
  const isQuoted = token.kind === "string" || token.kind === "template";
  if (slot === MARKER_SLOT) return token.kind === "string";
  return !isQuoted && token.text === slot;
}
function readMarker(walk2) {
  const isFit = CONDITION.every((slot, offset) => fitsSlot(walk2, slot, offset));
  if (!isFit) return false;
  const marker = decodeJsString(tokenAt(walk2, MARKER_AT).text);
  walk2.at += CONDITION.length;
  if (marker === false || marker.length > MAX_MARKER_CHARS) return false;
  return marker.length > 0 && marker;
}
var RunStep_locationScriptCondition_default = readMarker;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.locationScriptSkip.ts
var CLOSER_OF = /* @__PURE__ */ new Map([
  ["(", ")"],
  ["[", "]"],
  ["{", "}"]
]);
var CLOSERS = new Set(CLOSER_OF.values());
var PUNCT_MOVES = /* @__PURE__ */ new Map([
  ["(", "group"],
  ["[", "group"],
  ["{", "group"],
  [";", "end"],
  [")", "stop"],
  ["]", "stop"],
  ["}", "stop"]
]);
function groupStep(walk2, owed) {
  const token = tokenAt(walk2);
  if (token.kind === "end") return false;
  walk2.at += 1;
  const text = token.kind === "punct" ? token.text : "";
  const closer = CLOSER_OF.get(text);
  if (closer !== void 0) return owed.push(closer) > 0;
  return !CLOSERS.has(text) || owed.pop() === text;
}
function skipGroup(walk2) {
  const opener = tokenAt(walk2);
  if (opener.kind !== "punct" || !CLOSER_OF.has(opener.text)) return false;
  const owed = [];
  let isOk2 = groupStep(walk2, owed);
  while (isOk2 && owed.length > 0) isOk2 = groupStep(walk2, owed);
  return isOk2;
}
function tokenMove(token) {
  if (token.kind === "end") return "bad";
  if (token.kind === "name") return token.text === "else" ? "bad" : "next";
  if (token.kind !== "punct") return "next";
  return PUNCT_MOVES.get(token.text) ?? "next";
}
function moveOf(token, isFirst) {
  if (!isFirst && token.isLineStart) return "stop";
  const move = tokenMove(token);
  return isFirst && move === "stop" ? "bad" : move;
}
function skipStep(walk2, isFirst) {
  const token = tokenAt(walk2);
  const move = moveOf(token, isFirst);
  if (move === "group") return skipGroup(walk2) ? "next" : "bad";
  if (move === "next" || move === "end") walk2.at += 1;
  return move;
}
function skipSingle(walk2) {
  let move = skipStep(walk2, true);
  while (move === "next") move = skipStep(walk2, false);
  return move !== "bad";
}
function skipIf(walk2, depth) {
  if (depth > MAX_IF_DEPTH) return false;
  walk2.at += 1;
  if (!isPunctAt(walk2, "(") || !skipGroup(walk2)) return false;
  if (!skipBranch(walk2, depth)) return false;
  if (!takeName(walk2, "else")) return true;
  return skipBranch(walk2, depth);
}
function skipBranch(walk2, depth) {
  if (isPunctAt(walk2, "{")) return skipGroup(walk2);
  if (isNameAt(walk2, "if")) return skipIf(walk2, depth + 1);
  return skipSingle(walk2);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.locationScriptStatement.ts
var LOCATION_TARGETS = /* @__PURE__ */ new Set([
  "location",
  "window.location",
  "window.location.href",
  "document.location",
  "document.location.href",
  "top.location",
  "top.location.href"
]);
var IGNORED_CALLS = /* @__PURE__ */ new Set([
  "sessionStorage.removeItem",
  "localStorage.removeItem",
  "console.log"
]);
function takeLink(walk2) {
  const next = tokenAt(walk2, 1);
  if (!isPunctAt(walk2, ".") || next.kind !== "name") return "";
  walk2.at += 2;
  return next.text;
}
function readChain(walk2) {
  const first = takeToken(walk2, "name");
  if (first === false) return "";
  const names = [first.text];
  for (let link = takeLink(walk2); link !== ""; link = takeLink(walk2)) names.push(link);
  return names.join(".");
}
function walkAssignment(walk2) {
  if (!takePunct(walk2, "=")) return false;
  const token = takeToken(walk2, "string");
  if (token === false) return false;
  const url = decodeJsString(token.text);
  if (url === false) return false;
  walk2.targets.push(url);
  return true;
}
function walkIgnoredCall(walk2) {
  return isPunctAt(walk2, "(") && skipGroup(walk2);
}
function endStatement(walk2) {
  if (takePunct(walk2, ";")) return true;
  const token = tokenAt(walk2);
  return token.isLineStart || isPunctAt(walk2, "}");
}
var CHAIN_WALKERS = [
  { names: LOCATION_TARGETS, walk: walkAssignment },
  { names: IGNORED_CALLS, walk: walkIgnoredCall }
];
function walkChain(walk2) {
  const chain = readChain(walk2);
  const entry = CHAIN_WALKERS.find((walker) => walker.names.has(chain));
  if (entry === void 0) return false;
  return entry.walk(walk2) && endStatement(walk2);
}
var RunStep_locationScriptStatement_default = walkChain;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.locationScriptWalk.ts
function isClosedAt(walk2, closer) {
  return isEndAt(walk2) || isPunctAt(walk2, closer);
}
function walkUntil(walk2, depth, closer) {
  let isOk2 = true;
  while (isOk2 && !isClosedAt(walk2, closer)) isOk2 = walkStatement(walk2, depth);
  return isOk2;
}
function walkBranch(walk2, depth) {
  if (!takePunct(walk2, "{")) return walkStatement(walk2, depth);
  return walkUntil(walk2, depth, "}") && takePunct(walk2, "}");
}
function branchOf(isTaken) {
  return isTaken ? walkBranch : skipBranch;
}
function walkBranches(walk2, depth, isTaken) {
  if (!branchOf(isTaken)(walk2, depth)) return false;
  if (!takeName(walk2, "else")) return true;
  return branchOf(!isTaken)(walk2, depth);
}
function walkIf(walk2, depth) {
  if (depth > MAX_IF_DEPTH) return false;
  walk2.at += 1;
  const marker = RunStep_locationScriptCondition_default(walk2);
  if (marker === false) return false;
  const isTaken = walk2.userAgent.includes(marker);
  return walkBranches(walk2, depth, isTaken);
}
function walkStatement(walk2, depth) {
  if (isNameAt(walk2, "if")) return walkIf(walk2, depth + 1);
  return RunStep_locationScriptStatement_default(walk2);
}
function selectedTargets(tokens, userAgent) {
  const walk2 = { tokens, userAgent, targets: [], at: 0 };
  return walkUntil(walk2, 0, "") && walk2.targets;
}
var RunStep_locationScriptWalk_default = selectedTargets;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.locationCapture.ts
var OPEN_HEAD = /<script\b/gi;
var CLOSE_TAG = /<\/script>/gi;
function refuse3(step, reason) {
  return fail("GENERIC" /* Generic */, `${step.name} handoff ${reason}`);
}
function closedScript(html, bodyAt) {
  CLOSE_TAG.lastIndex = bodyAt;
  const close2 = CLOSE_TAG.exec(html);
  if (close2 === null) return false;
  return { body: html.slice(bodyAt, close2.index), end: close2.index + close2[0].length };
}
function scriptFrom(html, from) {
  OPEN_HEAD.lastIndex = from;
  const head = OPEN_HEAD.exec(html);
  if (head === null) return false;
  const bodyAt = html.indexOf(">", head.index) + 1;
  if (bodyAt === 0) return false;
  return closedScript(html, bodyAt);
}
function scriptBodies(html) {
  const bodies = [];
  for (let span = scriptFrom(html, 0); span !== false; span = scriptFrom(html, span.end)) {
    bodies.push(span.body);
  }
  return bodies;
}
function pickFrom(body, userAgent, picked) {
  const tokens = tokenizeScript(body);
  if (tokens === false) return false;
  const targets = RunStep_locationScriptWalk_default(tokens, userAgent);
  if (targets === false) return false;
  picked.push(...targets);
  return true;
}
function carryTarget(pick, target) {
  if (!URL.canParse(target, pick.stepUrl)) return refuse3(pick.step, "refused");
  const url = new URL(target, pick.stepUrl);
  if (!UrlRule_default(url, pick.capture.url)) return refuse3(pick.step, "refused");
  return succeed({ [pick.capture.into]: url.href });
}
function captureFrom(pick, html) {
  const picked = [];
  const bodies = scriptBodies(html);
  const isRead = bodies.every((body) => pickFrom(body, pick.capture.userAgent, picked));
  if (!isRead) return refuse3(pick.step, "script unsupported");
  if (picked.length === 0) return refuse3(pick.step, "missing");
  if (picked.length > 1) return refuse3(pick.step, "ambiguous");
  return carryTarget(pick, picked[0]);
}
function captureLocation(args, resp, url) {
  const { step } = args;
  if (step.locationCapture === void 0) return succeed({});
  const pick = { step, capture: step.locationCapture, stepUrl: url };
  const html = answerText(resp);
  return captureFrom(pick, html);
}
var RunStep_locationCapture_default = captureLocation;
var INERT_TAGS = /* @__PURE__ */ new Set(["template", "noscript"]);
var HTML_WHITESPACE = /* @__PURE__ */ new Set(["	", "\n", "\f", "\r", " "]);
var DEFAULT_SCRIPT_TYPE = "text/javascript";
var JAVASCRIPT_TYPES = /* @__PURE__ */ new Set([
  "application/ecmascript",
  "application/javascript",
  "application/x-ecmascript",
  "application/x-javascript",
  "text/ecmascript",
  DEFAULT_SCRIPT_TYPE,
  "text/javascript1.0",
  "text/javascript1.1",
  "text/javascript1.2",
  "text/javascript1.3",
  "text/javascript1.4",
  "text/javascript1.5",
  "text/jscript",
  "text/livescript",
  "text/x-ecmascript",
  "text/x-javascript"
]);
function attribute(node, name) {
  return node.attrs.find((item) => item.name === name)?.value ?? false;
}
function isActive(node) {
  return node.namespaceURI === html.NS.HTML && !INERT_TAGS.has(node.tagName);
}
function collect(node, pending, elements) {
  if ("tagName" in node && !isActive(node)) return node;
  if ("tagName" in node) elements.push(node);
  if ("childNodes" in node) pending.push(...[...node.childNodes].reverse());
  return node;
}
function activeElements(html) {
  const pending = [parse(html, { scriptingEnabled: true })];
  const elements = [];
  for (let node = pending.pop(); node !== void 0; node = pending.pop()) {
    collect(node, pending, elements);
  }
  return elements;
}
function scriptType(node) {
  const type = attribute(node, "type");
  if (type !== false) return type === "" ? DEFAULT_SCRIPT_TYPE : type.toLowerCase();
  const language = attribute(node, "language");
  return language === false || language === "" ? DEFAULT_SCRIPT_TYPE : `text/${language.toLowerCase()}`;
}
function allowsEvent(node) {
  const target = attribute(node, "for");
  const event = attribute(node, "event");
  if (target === false || event === false) return true;
  const name = event.trim().toLowerCase();
  return target.trim().toLowerCase() === "window" && ["onload", "onload()"].includes(name);
}
function classicType(node, type) {
  if (attribute(node, "type") === false) return type;
  let start = 0;
  let end = type.length;
  while (start < end && HTML_WHITESPACE.has(type[start])) start += 1;
  while (end > start && HTML_WHITESPACE.has(type[end - 1])) end -= 1;
  return type.slice(start, end);
}
function isExecutableScript(node) {
  if (node.tagName !== "script") return false;
  const type = scriptType(node);
  if (type === "module") return true;
  const classic = classicType(node, type);
  if (!JAVASCRIPT_TYPES.has(classic) || attribute(node, "nomodule") !== false) return false;
  return allowsEvent(node);
}
function scriptText(node) {
  const texts = node.childNodes.filter(
    (child2) => child2.nodeName === "#text"
  );
  return texts.map((child2) => child2.value).join("");
}
function isNamedProperty(property, field) {
  return property.type === "ObjectProperty" && property.key.type === "StringLiteral" && property.key.value === field;
}
function hasDuplicateJsonField(json, field) {
  const expression = parseExpression(json);
  if (expression.type !== "ObjectExpression") return false;
  const matching = expression.properties.filter((property) => isNamedProperty(property, field));
  return matching.length > 1;
}
function propertyName(property) {
  if (typeof property !== "object" || property === null) return false;
  const key = Reflect.get(property, "key");
  if (typeof key !== "object" || key === null) return false;
  const value = Reflect.get(key, "value");
  return typeof value === "string" ? value : false;
}
function hasRepeatedProperties(properties) {
  const names = properties.map(propertyName);
  return names.includes(false) || new Set(names).size !== names.length;
}
function anyDuplicate(nodes) {
  return nodes.some(hasDuplicateNode);
}
function childrenOf(node, field) {
  const children2 = Reflect.get(node, field);
  return Array.isArray(children2) ? children2 : [];
}
function hasDuplicateObject(node) {
  const properties = childrenOf(node, "properties");
  return hasRepeatedProperties(properties) || anyDuplicate(properties);
}
function hasDuplicateNode(node) {
  if (typeof node !== "object" || node === null) return false;
  const type = Reflect.get(node, "type");
  const value = Reflect.get(node, "value");
  if (type === "ObjectProperty") return hasDuplicateNode(value);
  const elements = childrenOf(node, "elements");
  if (type === "ArrayExpression") return anyDuplicate(elements);
  if (type !== "ObjectExpression") return false;
  return hasDuplicateObject(node);
}
function hasDuplicateJsonKeys(json) {
  const expression = parseExpression(json);
  return hasDuplicateNode(expression);
}
function child(node, name) {
  const value = Reflect.get(node, name);
  return literalsOf(value);
}
function children(node, name) {
  const value = Reflect.get(node, name);
  return Array.isArray(value) ? value.flatMap((item) => literalsOf(item)) : [];
}
function literal(node) {
  const value = Reflect.get(node, "value");
  return typeof value === "string" ? [value] : [];
}
var CHILD_FIELDS = {
  ExpressionStatement: "expression",
  VariableDeclarator: "init",
  AssignmentExpression: "right",
  ObjectProperty: "value"
};
var CHILD_LISTS = {
  VariableDeclaration: "declarations",
  ObjectExpression: "properties",
  ArrayExpression: "elements"
};
function isIdentifier(node, name) {
  if (typeof node !== "object" || node === null) return false;
  return Reflect.get(node, "type") === "Identifier" && Reflect.get(node, "name") === name;
}
function hasOneArgument(node) {
  const args = Reflect.get(node, "arguments");
  return Array.isArray(args) && args.length === 1;
}
function isJsonParse(node) {
  if (!hasOneArgument(node)) return false;
  const callee = Reflect.get(node, "callee");
  if (typeof callee !== "object" || callee === null) return false;
  if (Reflect.get(callee, "type") !== "MemberExpression") return false;
  if (Reflect.get(callee, "computed") !== false) return false;
  const object = Reflect.get(callee, "object");
  const property = Reflect.get(callee, "property");
  return isIdentifier(object, "JSON") && isIdentifier(property, "parse");
}
function literalsOf(node) {
  if (typeof node !== "object" || node === null) return [];
  const type = Reflect.get(node, "type");
  if (typeof type !== "string") return [];
  if (type === "StringLiteral") return literal(node);
  if (type === "CallExpression" && isJsonParse(node)) return children(node, "arguments");
  if (Object.hasOwn(CHILD_FIELDS, type)) return child(node, CHILD_FIELDS[type]);
  if (Object.hasOwn(CHILD_LISTS, type)) return children(node, CHILD_LISTS[type]);
  return [];
}
function statementLiterals(node) {
  if (Reflect.get(node, "type") !== "ExpressionStatement") return literalsOf(node);
  const expression = Reflect.get(node, "expression");
  if (typeof expression !== "object" || expression === null) return [];
  return Reflect.get(expression, "type") === "AssignmentExpression" ? literalsOf(expression) : [];
}
function scriptJsonLiterals(text) {
  const statements = parse$1(text, { sourceType: "unambiguous" }).program.body;
  return statements.flatMap(statementLiterals);
}
var ScriptJsonExpressions_default = scriptJsonLiterals;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Parsing/ScriptJsonCapture.ts
function rootField(parsed, field) {
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return false;
  if (!Object.hasOwn(parsed, field)) return false;
  const value = Reflect.get(parsed, field);
  return typeof value === "string" ? value : false;
}
function jsonFailure(error) {
  if (error instanceof SyntaxError) return false;
  throw error;
}
function uniqueValue(text, field, value) {
  if (hasDuplicateJsonField(text, field)) throw new RangeError("duplicate JSON key");
  return value;
}
function fieldOf2(text, field) {
  if (!text.trimStart().startsWith("{")) return false;
  try {
    const parsed = JSON.parse(text);
    const value = rootField(parsed, field);
    return uniqueValue(text, field, value);
  } catch (error) {
    return jsonFailure(error);
  }
}
function isValidValue(value, input, pattern) {
  return value !== false && value.length > 0 && value.length <= input.maxChars && pattern.test(value);
}
function valuesOf(input) {
  const scripts = activeElements(input.html).filter(isExecutableScript);
  const inline = scripts.filter((node) => attribute(node, "src") === false);
  const texts = inline.map(scriptText);
  const literals = texts.flatMap(ScriptJsonExpressions_default);
  const values = literals.map((text) => fieldOf2(text, input.field));
  const pattern = new RegExp(input.pattern, "u");
  const valid = values.filter((value) => isValidValue(value, input, pattern));
  return [...new Set(valid)];
}
function selectValue(input) {
  const values = valuesOf(input);
  if (values.length === 1) return succeed(values[0]);
  return fail("GENERIC" /* Generic */, "script JSON field missing or ambiguous");
}
function scriptFailure(error) {
  if (!(error instanceof SyntaxError || error instanceof RangeError)) throw error;
  return fail("GENERIC" /* Generic */, "script JSON invalid");
}
function captureScriptJson(input) {
  try {
    return selectValue(input);
  } catch (error) {
    return scriptFailure(error);
  }
}
var ScriptJsonCapture_default = captureScriptJson;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Parsing/SdkInlineQueue.ts
function safeProperty(property) {
  if (property.type !== "ObjectProperty" || property.computed) return false;
  const { key, value } = property;
  if (key.type !== "Identifier" && key.type !== "StringLiteral") return false;
  const name = key.type === "Identifier" ? key.name : key.value;
  if (name === "" || name.toLowerCase() === "src") return false;
  return ["StringLiteral", "NumericLiteral", "BooleanLiteral", "NullLiteral"].includes(value.type);
}
function isInlineQueue(node) {
  if (node.arguments.length !== 1) return false;
  const argument = node.arguments[0];
  if (argument.type !== "ArrayExpression" || argument.elements.length !== 2) return false;
  const [marker, props] = argument.elements;
  if (marker?.type !== "NumericLiteral" || marker.value !== 0) return false;
  return props?.type === "ObjectExpression" && props.properties.every(safeProperty);
}
var SdkInlineQueue_default = isInlineQueue;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Parsing/SdkQueue.ts
function isQueue(node) {
  if (node.type !== "MemberExpression" || node.computed) return false;
  if (node.object.type !== "Identifier" || node.object.name !== "self") return false;
  return node.property.type === "Identifier" && node.property.name === "__next_s";
}
function initializesQueue(node) {
  if (node.type !== "AssignmentExpression" || node.operator !== "=" || !isQueue(node.left))
    return false;
  const right = node.right;
  if (right.type !== "LogicalExpression" || right.operator !== "||" || !isQueue(right.left))
    return false;
  return right.right.type === "ArrayExpression" && right.right.elements.length === 0;
}
function firstSource(node) {
  if (node.arguments.length !== 1) throw new SyntaxError("invalid script queue arguments");
  const first = node.arguments.at(0);
  const source = first?.type === "ArrayExpression" ? first.elements[0] : void 0;
  if (source?.type !== "StringLiteral") throw new SyntaxError("invalid script queue source");
  return source.value;
}
function sourceOf(node) {
  if (node.type !== "CallExpression" || node.callee.type !== "MemberExpression") return false;
  const { callee } = node;
  if (callee.computed || callee.property.type !== "Identifier" || callee.property.name !== "push")
    return false;
  if (!isQueue(callee.object) && !initializesQueue(callee.object)) return false;
  if (SdkInlineQueue_default(node)) return false;
  return firstSource(node);
}
function queueSources(text) {
  if (!text.includes("__next_s")) return [];
  const statements = parse$1(text, { sourceType: "unambiguous" }).program.body;
  return statements.flatMap((statement) => {
    if (statement.type !== "ExpressionStatement") return [];
    const source = sourceOf(statement.expression);
    return source === false ? [] : [source];
  });
}
var SdkQueue_default = queueSources;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Parsing/SdkReference.ts
function baseOf(elements, answerUrl) {
  const base = elements.find((node) => node.tagName === "base" && attribute(node, "href") !== false);
  const href = base ? attribute(base, "href") : false;
  return new URL(href || answerUrl, answerUrl);
}
function sourcesOf(node) {
  const src = attribute(node, "src");
  if (src !== false) return [src];
  const text = scriptText(node);
  return SdkQueue_default(text);
}
function resolveSource(source, base) {
  const url = URL.parse(source, base);
  if (source.trim() === "" || url === null) throw new TypeError("invalid script source");
  return url;
}
function matchingSources(input) {
  const elements = activeElements(input.html);
  const base = baseOf(elements, input.answerUrl);
  const sources = elements.filter(isExecutableScript).flatMap(sourcesOf);
  const urls = sources.map((source) => resolveSource(source, base));
  const candidates = urls.filter((url) => UrlRule_default(url, input.rules)).map((url) => url.href);
  return [...new Set(candidates)];
}
function selectReference(input) {
  const unique = matchingSources(input);
  if (unique.length === 1) return succeed(unique[0]);
  return fail("GENERIC" /* Generic */, "SDK reference missing or ambiguous");
}
function captureSdkReference(input) {
  try {
    return selectReference(input);
  } catch {
    return fail("GENERIC" /* Generic */, "SDK reference invalid");
  }
}
var SdkReference_default = captureSdkReference;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.structuredCapture.ts
function slotsOfMap(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return [];
  return Object.keys(value);
}
function structuredSlotsOf(step) {
  const capture = step.structuredCapture;
  if (typeof capture !== "object" || capture === null) return [];
  const kind = Reflect.get(capture, "kind");
  const into = Reflect.get(capture, "into");
  if (kind !== "jwt-claims") return typeof into === "string" ? [into] : [];
  const slots = Reflect.get(capture, "captures");
  return slotsOfMap(slots);
}
function captureSdk(capture, html, answerUrl) {
  if (capture.kind !== "sdk-reference") return fail("GENERIC" /* Generic */, "capture invalid");
  return SdkReference_default({ html, answerUrl, rules: capture.url });
}
function captureJson(capture, html) {
  if (capture.kind !== "script-json") return fail("GENERIC" /* Generic */, "capture invalid");
  return ScriptJsonCapture_default({ ...capture, html });
}
var CAPTURES = { "sdk-reference": captureSdk, "script-json": captureJson };
function captureValue(capture, html, answerUrl) {
  const handler = CAPTURES[capture.kind];
  return handler(capture, html, answerUrl);
}
function captureToCarry(capture, resp, answerUrl) {
  const html = answerText(resp);
  const result = captureValue(capture, html, answerUrl);
  if (!isOk(result)) return result;
  return succeed({ [capture.into]: result.value });
}
function captureStructured(args, resp, answerUrl) {
  const capture = args.step.structuredCapture;
  if (capture === void 0 || capture.kind === "jwt-claims") return succeed({});
  return captureToCarry(capture, resp, answerUrl);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.finalUrl.ts
function isAllowedFinal(step, url) {
  const redirect = step.redirect;
  if (typeof redirect !== "object" || !URL.canParse(url)) return false;
  const target = new URL(url);
  return UrlRule_default(target, redirect.allow);
}
function carryFinalUrl(bundle) {
  const step = bundle.fireScope.step;
  const slot = step.finalUrlInto;
  if (slot === void 0) return succeed({});
  const url = bundle.fireArgs.headerCapture?.urls[0] ?? "";
  if (!isAllowedFinal(step, url))
    return fail("GENERIC" /* Generic */, `${step.name} final url refused`);
  return succeed({ [slot]: url });
}
var RunStep_finalUrl_default = carryFinalUrl;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.headerCarry.ts
var NO_HEADERS = /* @__PURE__ */ new Map();
function keepAnswer(store, headers, url) {
  store.seen.clear();
  for (const [name, value] of Object.entries(headers)) store.seen.set(name, value);
  store.urls.splice(0, store.urls.length, url);
  return store.seen.size;
}
function captureOf(step) {
  const slots = Object.values(step.headerExtractsToCarry ?? {});
  const names = slots.map((extract) => extract.header.toLowerCase());
  const store = { seen: /* @__PURE__ */ new Map(), urls: [] };
  const take = (headers, _status, url) => keepAnswer(store, headers, url);
  return { sink: { names, take }, ...store };
}
function isCapturing(step) {
  return step.headerExtractsToCarry !== void 0 || step.finalUrlInto !== void 0 || step.formCapture !== void 0 || step.locationCapture !== void 0 || step.structuredCapture !== void 0 && step.structuredCapture.kind !== "jwt-claims";
}
function attachHeaderCapture(fire, step) {
  if (!isCapturing(step)) return fire;
  const headerCapture = captureOf(step);
  const policy = { ...fire.policy, headerSink: headerCapture.sink };
  return { ...fire, policy, headerCapture };
}
function carriedOf(seen, slot) {
  const [name, extract] = slot;
  const header = extract.header.toLowerCase();
  const value = seen.get(header) ?? extract.fallback;
  if (value === void 0) return false;
  return [name, value];
}
function isCarried(carried) {
  return carried !== false;
}
function headerMissing(stepName) {
  return fail("GENERIC" /* Generic */, `${stepName} header missing`);
}
function carryHeaders(bundle) {
  const step = bundle.fireScope.step;
  const seen = bundle.fireArgs.headerCapture?.seen ?? NO_HEADERS;
  const slots = Object.entries(step.headerExtractsToCarry ?? {});
  const carried = slots.map((slot) => carriedOf(seen, slot));
  const present = carried.filter(isCarried);
  if (present.length < carried.length) return headerMissing(step.name);
  const carry = Object.fromEntries(present);
  return succeed(carry);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.answerSlots.ts
function responseSlots(bundle) {
  const headerProc = carryHeaders(bundle);
  if (!isOk(headerProc)) return headerProc;
  const finalProc = RunStep_finalUrl_default(bundle);
  if (!isOk(finalProc)) return finalProc;
  return succeed({ ...headerProc.value, ...finalProc.value });
}
function captureUrlOf(bundle) {
  const text = bundle.fireArgs.headerCapture?.urls[0];
  const parsed = text === void 0 ? null : URL.parse(text);
  if (parsed?.protocol === "http:" || parsed?.protocol === "https:") return succeed(parsed.href);
  return fail("GENERIC" /* Generic */, `${bundle.fireScope.step.name} answer url missing`);
}
function readPageSlots(args, resp, url) {
  const form = RunStep_formCapture_default(args, resp, url);
  if (!isOk(form)) return form;
  const location = RunStep_locationCapture_default(args, resp, url);
  if (!isOk(location)) return location;
  const structured = captureStructured(args, resp, url);
  if (!isOk(structured)) return structured;
  return succeed({ ...form.value, ...location.value, ...structured.value });
}
function hasPageCapture(args) {
  const { formCapture, locationCapture, structuredCapture } = args.step;
  if (formCapture !== void 0 || locationCapture !== void 0) return true;
  return structuredCapture !== void 0 && structuredCapture.kind !== "jwt-claims";
}
function pageSlots(bundle, resp) {
  const args = bundle.fireScope;
  if (!hasPageCapture(args)) return succeed({});
  const url = captureUrlOf(bundle);
  if (!isOk(url)) return url;
  return readPageSlots(args, resp, url.value);
}
function textSlots(bundle, resp) {
  const captured = captureText(bundle.fireScope.step, resp);
  if (!isOk(captured)) return captured;
  const page = pageSlots(bundle, resp);
  if (!isOk(page)) return page;
  return succeed({ ...captured.value, ...page.value });
}
function answerSlots(bundle, resp) {
  const responseProc = responseSlots(bundle);
  if (!isOk(responseProc)) return responseProc;
  const textProc = textSlots(bundle, resp);
  if (!isOk(textProc)) return textProc;
  return succeed({ ...responseProc.value, ...textProc.value });
}
var RunStep_answerSlots_default = answerSlots;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Jwt/IssuedJwtPayload.ts
var JWT_SEGMENTS = 3;
var BASE64URL = /^[\w-]+$/u;
var INVALID_UTF8 = "ERR_ENCODING_INVALID_ENCODED_DATA";
function isCanonicalSegment(segment) {
  if (!BASE64URL.test(segment)) return false;
  return Buffer.from(segment, "base64url").toString("base64url") === segment;
}
function utf8Failure(error) {
  if (typeof error === "object" && error !== null && Reflect.get(error, "code") === INVALID_UTF8)
    return false;
  throw error;
}
function decodeUtf8(bytes) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    return decoder.decode(bytes);
  } catch (error) {
    return utf8Failure(error);
  }
}
function decodeObject(encoded) {
  const bytes = Buffer.from(encoded, "base64url");
  const text = decodeUtf8(bytes);
  if (text === false) return false;
  const parsed = JSON.parse(text);
  if (!isPlainObject(parsed) || hasDuplicateJsonKeys(text)) return false;
  return parsed;
}
function decodeFailure(error) {
  if (error instanceof SyntaxError || error instanceof RangeError) {
    return false;
  }
  throw error;
}
function jsonObject(encoded) {
  try {
    return decodeObject(encoded);
  } catch (error) {
    return decodeFailure(error);
  }
}
function issuedJwtPayload(token, maxChars) {
  if (token.length === 0 || token.length > maxChars) return false;
  const parts = token.split(".");
  if (parts.length !== JWT_SEGMENTS || !parts.every(isCanonicalSegment)) return false;
  if (jsonObject(parts[0]) === false) return false;
  return jsonObject(parts[1]);
}
var IssuedJwtPayload_default = issuedJwtPayload;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Jwt/JwtClaimCapture.ts
var INVALID_CLAIMS = "jwt claims invalid";
function isBound(input, entry) {
  const [pointer, ref] = entry;
  const claim = walkPointer(input.payload, pointer);
  const expected = resolveRefText(ref, input.scope);
  if (!isOk(claim) || !isSafeText(claim.value, input.maxChars)) return false;
  return expected !== false && claim.value === expected;
}
function claimSlot(payload, entry) {
  const [slot, config] = entry;
  const claim = walkPointer(payload, config.pointer);
  if (!isOk(claim) || !isSafeText(claim.value, config.maxChars)) return false;
  const policy = Reflect.get(config, "rejectBlank");
  if (policy !== void 0 && policy !== true) return false;
  if (policy === true && claim.value.trim() === "") return false;
  return [slot, claim.value];
}
function readClaimSlots(payload, capture) {
  const entries = Object.entries(capture.captures);
  const slots = entries.map((entry) => claimSlot(payload, entry));
  if (slots.includes(false)) return fail("GENERIC" /* Generic */, INVALID_CLAIMS);
  const present = slots.filter((slot) => slot !== false);
  const captured = Object.fromEntries(present);
  return succeed(captured);
}
function isFutureExpiry(expiry) {
  if (typeof expiry !== "number" || !Number.isSafeInteger(expiry)) return false;
  return expiry > Math.floor(Date.now() / 1e3);
}
function freshClaims(capture, scope) {
  const token = scope.carry[capture.from];
  if (typeof token !== "string") return false;
  const payload = IssuedJwtPayload_default(token, capture.maxTokenChars);
  return payload !== false && isFutureExpiry(payload.exp) ? payload : false;
}
function captureJwtClaims(capture, scope) {
  const payload = freshClaims(capture, scope);
  if (payload === false) return fail("GENERIC" /* Generic */, INVALID_CLAIMS);
  const entries = Object.entries(capture.equals);
  const binding = { payload, scope, maxChars: capture.maxTokenChars };
  if (!entries.every((entry) => isBound(binding, entry)))
    return fail("GENERIC" /* Generic */, INVALID_CLAIMS);
  return readClaimSlots(payload, capture);
}
var JwtClaimCapture_default = captureJwtClaims;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.jwtCapture.ts
function applyJwtCapture(step, scope) {
  const capture = step.structuredCapture;
  if (capture?.kind !== "jwt-claims") return succeed(scope);
  const claims = JwtClaimCapture_default(capture, scope);
  if (!isOk(claims)) return claims;
  return succeed({ ...scope, carry: { ...scope.carry, ...claims.value } });
}
var RunStep_jwtCapture_default = applyJwtCapture;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.derive.ts
function stepDeriveArgs(step, scope) {
  const carry = { ...scope.carry };
  const owner = `${step.name} derive`;
  return { config: scope.config, creds: scope.creds, carry, owner };
}
function deriveStepCarry(step, scope) {
  const bound = RunStep_jwtCapture_default(step, scope);
  if (!isOk(bound)) return bound;
  const entries = step.deriveCarry ?? [];
  if (entries.length === 0) return bound;
  const args = stepDeriveArgs(step, bound.value);
  const derived = applyDerivations(entries, args);
  if (!isOk(derived)) return derived;
  return succeed({ ...bound.value, carry: derived.value });
}
var RunStep_derive_default = deriveStepCarry;
var PEM_BEGIN = "-----BEGIN ";
var CERT_BEGIN = "-----BEGIN CERTIFICATE-----";
function isSingleCertBlock(text) {
  const blocks = text.split(PEM_BEGIN).length - 1;
  return blocks === 1 && text.includes(CERT_BEGIN);
}
function parsedCert(text) {
  try {
    return new X509Certificate(text);
  } catch {
    return false;
  }
}
function isCertifying(cert, keyPem) {
  try {
    const key = createPrivateKey(keyPem);
    return cert.checkPrivateKey(key);
  } catch {
    return false;
  }
}
function isCurrent(cert) {
  const now = Date.now();
  return cert.validFromDate.getTime() <= now && now <= cert.validToDate.getTime();
}
function isPemCertificate(text, rule, context) {
  if (rule.pemCertificate === void 0) return true;
  if (!isSingleCertBlock(text)) return false;
  const cert = parsedCert(text);
  const keyPem = resolveRefText(rule.pemCertificate.keyRef, context.scope);
  if (cert === false || keyPem === false) return false;
  return isCurrent(cert) && isCertifying(cert, keyPem);
}
var RunStep_pemRule_default = isPemCertificate;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.extractTypes.ts
function isText(value) {
  return typeof value === "string";
}
function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}
function isRecord4(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isList(value) {
  return Array.isArray(value);
}
var TYPE_CHECKS = {
  string: isText,
  number: isFiniteNumber,
  object: isRecord4,
  array: isList
};
function isTypeSound(value, rule) {
  if (rule.type === void 0) return true;
  const isType = TYPE_CHECKS[rule.type];
  return isType(value);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.optional.ts
var LOG5 = getDebug(import.meta.url);
function optionalRawValue(resp, pointer) {
  const walked2 = walkPointer(resp, pointer);
  if (!isOk(walked2) || walked2.value === null) return false;
  if (typeof walked2.value === "string" && walked2.value.trim() === "") return false;
  return { kept: walked2.value };
}
function presentText(resp, pointer) {
  const raw = optionalRawValue(resp, pointer);
  return raw !== false && typeof raw.kept === "string" ? raw.kept : false;
}
function logKept(fold, slot) {
  LOG5.debug({ step: fold.stepName, slot, kept: true, message: "optional slot kept" });
  return true;
}
function isKept(fold, entry, text) {
  const [slot, extract] = entry;
  const held = fold.prior[slot];
  if (extract.keepExisting !== true || typeof held !== "string" || held.length === 0) return false;
  if (text !== false && text !== held) logKept(fold, slot);
  return true;
}
function absorbOptional(acc, entry, fold) {
  const [slot, extract] = entry;
  const text = presentText(fold.resp, extract.pointer);
  if (isKept(fold, entry, text)) return acc;
  if (text !== false) return { ...acc, [slot]: text };
  if (extract.fallback === void 0) return acc;
  return { ...acc, [slot]: extract.fallback };
}
function extractOptional(resp, step, prior) {
  const entries = Object.entries(step.optionalExtractsToCarry ?? {});
  const fold = { resp, stepName: step.name, prior };
  const empty = {};
  return entries.reduce((acc, entry) => absorbOptional(acc, entry, fold), empty);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.stepUrl.ts
var RAW_QUERY_TEXT = /^[\x21-\x7E]{1,32768}$/;
var RAW_QUERY_BANNED = /[#<>"'\\]/;
function isRawQuery(text) {
  if (typeof text !== "string") return false;
  return RAW_QUERY_TEXT.test(text) && !RAW_QUERY_BANNED.test(text);
}
function rawQueryOf(input, raw) {
  const joined2 = JoinTemplate_default({ $join: raw }, input.scope);
  if (!isOk(joined2)) return joined2;
  if (isRawQuery(joined2.value)) return succeed(joined2.value);
  return fail("GENERIC" /* Generic */, `${input.step.name} raw query invalid`);
}
function withRawQuery(url, raw) {
  const [base] = url.split("#", 1);
  const glue = base.includes("?") ? "&" : "?";
  return `${base}${glue}${raw}`;
}
function carriedUrl(input, slot) {
  const text = input.scope.carry[slot];
  const parsed = typeof text === "string" ? URL.parse(text) : null;
  if (parsed !== null && UrlRule_default(parsed, input.carriedUrlRules ?? []))
    return succeed(parsed.href);
  return fail("GENERIC" /* Generic */, `${input.step.name} carried url invalid`);
}
function stepBaseUrlOf(input) {
  const slot = input.step.urlFromCarry;
  if (slot !== void 0) return carriedUrl(input, slot);
  return resolveWkUrl(input.step.urlTag, input.companyId);
}
function stepUrlOf(input) {
  const url = stepBaseUrlOf(input);
  const raw = input.step.rawQuery;
  if (!isOk(url) || raw === void 0) return url;
  const text = rawQueryOf(input, raw);
  if (!isOk(text)) return text;
  const withRaw = withRawQuery(url.value, text.value);
  return succeed(withRaw);
}
function isPlainStep(input) {
  return input.step.urlFromCarry === void 0 && input.step.rawQuery === void 0;
}
function sendTargetOf(input, url) {
  return isPlainStep(input) ? input.step.urlTag : literalUrl(url);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.extractRules.ts
var DEFAULT_MAX_CHARS = 8192;
function isWithinMax(text, rule) {
  return text.length <= (rule.maxChars ?? DEFAULT_MAX_CHARS);
}
function isOneOf(text, rule) {
  return rule.oneOf?.includes(text) ?? true;
}
function isPatternMatch(text, rule) {
  if (rule.pattern === void 0) return true;
  const whole = new RegExp(`^(?:${rule.pattern})$`, "u");
  return whole.test(text);
}
function parsedUrl(text, stepUrl) {
  try {
    return new URL(text, stepUrl);
  } catch {
    return false;
  }
}
function isAllowedUrl(text, rule, input) {
  if (rule.url === void 0) return true;
  const target = parsedUrl(text, input.stepUrl);
  return target !== false && UrlRule_default(target, rule.url);
}
var TEXT_CHECKS = [
  isWithinMax,
  isOneOf,
  isPatternMatch,
  isAllowedUrl,
  RunStep_pemRule_default
];
function hasTextCheck(rule) {
  const { transform, oneOf, pattern, url, maxChars, pemCertificate, equalsRef } = rule;
  const checks = [transform, oneOf, pattern, url, maxChars, pemCertificate, equalsRef];
  return checks.some((check) => check !== void 0);
}
function checkText(text, rule, input) {
  const shaped = rule.transform === "lower" ? text.toLowerCase() : text;
  const isSound = TEXT_CHECKS.every((check) => check(shaped, rule, input));
  return isSound && { kept: shaped };
}
function checkValue(value, rule, input) {
  if (!isTypeSound(value, rule)) return false;
  if (typeof value === "string") return checkText(value, rule, input);
  if (!hasTextCheck(rule)) return { kept: value };
  if (!isFiniteNumber(value)) return false;
  const text = String(value);
  return checkText(text, rule, input);
}
function isCarriedSlot(step, slot) {
  const headers = step.headerExtractsToCarry ?? {};
  if (Object.hasOwn(step.extractsToCarry, slot) || Object.hasOwn(headers, slot)) return true;
  return captureSlotsOf(step).includes(slot);
}
function optionalCarriedValue(input, slot) {
  if (Object.hasOwn(input.carry, slot)) return { kept: input.carry[slot] };
  if (input.step.preHook?.intoCarryField !== slot) return false;
  return Object.hasOwn(input.scope.carry, slot) ? { kept: input.scope.carry[slot] } : false;
}
function slotValue(input, slot) {
  if (isCarriedSlot(input.step, slot)) return { kept: input.carry[slot] };
  const optional = input.step.optionalExtractsToCarry?.[slot];
  if (optional === void 0) return false;
  const held = input.scope.carry[slot];
  if (optional.keepExisting === true && typeof held === "string" && held.length > 0) return false;
  return optionalRawValue(input.resp, optional.pointer) || optionalCarriedValue(input, slot);
}
function isRefEqual(kept, rule, input) {
  if (rule.equalsRef === void 0) return true;
  const expected = resolveRefText(rule.equalsRef, input.scope);
  return expected !== false && kept === expected;
}
function refuseSlot(input, slot, reason) {
  return fail("GENERIC" /* Generic */, `${input.step.name} extract ${slot} ${reason}`);
}
function checkSlot(input, entry) {
  const [slot, rule] = entry;
  const read = slotValue(input, slot);
  if (read === false) return succeed({});
  const checked = checkValue(read.kept, rule, input);
  if (checked === false) return refuseSlot(input, slot, "invalid");
  if (!isRefEqual(checked.kept, rule, input)) return refuseSlot(input, slot, "mismatch");
  return succeed({ [slot]: checked.kept });
}
function isRefused2(verdict) {
  return !isOk(verdict);
}
function ruleEntriesOf(step) {
  const rules = step.extractRules ?? {};
  const unruled = captureSlotsOf(step).filter((slot) => !Object.hasOwn(rules, slot));
  return [...Object.entries(rules), ...unruled.map((slot) => [slot, {}])];
}
function applyExtractRules(input) {
  const entries = ruleEntriesOf(input.step);
  const verdicts = entries.map((entry) => checkSlot(input, entry));
  const refused2 = verdicts.find(isRefused2);
  if (refused2) return refused2;
  const slots = verdicts.filter(isOk).map((verdict) => verdict.value);
  const ruled = slots.reduce((carry, slot) => ({ ...carry, ...slot }), input.carry);
  return succeed(ruled);
}
function ruleStepCarry(bundle, resp, carry) {
  const { fireScope, preparedScope: scope } = bundle;
  const urlProc = stepBaseUrlOf(fireScope);
  if (!isOk(urlProc)) return urlProc;
  return applyExtractRules({ step: fireScope.step, resp, carry, stepUrl: urlProc.value, scope });
}
var RunStep_extractRules_default = ruleStepCarry;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.failure.ts
var STATUS_MARKER = /^\S+ \S+ (\d{3}):\s/;
var REFUSAL_REASONS = [
  REDIRECT_REFUSED_REASON,
  DOCUMENT_UNVERIFIED_REASON,
  TEXT_TOO_LONG_REASON,
  LATIN1_UNENCODABLE_REASON,
  TEXT_BODY_REFUSED_REASON,
  MEDIA_TYPE_REFUSED_REASON,
  BODY_NOT_UTF8_REASON
].join("|");
var POLICY_REFUSAL = new RegExp(
  String.raw`^\S+ \S+ (HTTP \d{3}(?: (?:${REFUSAL_REASONS}))?|${REFUSAL_REASONS})$`
);
var INTEGRITY_REFUSAL_REASONS = /* @__PURE__ */ new Set([
  RESPONSE_BYTE_LIMIT_REASON,
  RESPONSE_DIGEST_MISMATCH_REASON,
  RESPONSE_INTEGRITY_INVALID_REASON,
  RESPONSE_INTEGRITY_UNSUPPORTED_REASON
]);
function readStatus(message) {
  return STATUS_MARKER.exec(message)?.[1] ?? "";
}
function readRefusal(message) {
  return POLICY_REFUSAL.exec(message)?.[1] ?? "";
}
function statusOf(failure) {
  if (failure.httpStatus !== void 0) return String(failure.httpStatus);
  return readStatus(failure.errorMessage);
}
function describeFailure(failure) {
  const status = statusOf(failure);
  if (status.length > 0) return `HTTP ${status}`;
  const refusal2 = readRefusal(failure.errorMessage);
  if (refusal2.length > 0) return refusal2;
  return failure.errorType;
}
function isFixedReason(failure) {
  if (isWafBlocked(failure)) return true;
  if (failure.responseIntegrityRefusal !== true) return false;
  return INTEGRITY_REFUSAL_REASONS.has(failure.errorMessage);
}
function typeByStatus(step, failure) {
  const status = statusOf(failure);
  const mapped = step.httpFailureMap?.[status];
  return mapped ?? failure.errorType;
}
function isRefusedSession(step, failure) {
  const rule = step.redirectRefusalIsAuthRejected;
  if (rule === void 0) return false;
  const refusal2 = failure.redirectRefusal;
  if (refusal2 === void 0) return false;
  if (!rule.statuses.includes(refusal2.status)) return false;
  return refusal2.origin === rule.origin && refusal2.path === rule.path;
}
function sanitiseStepFailure(step, failure) {
  if (isFixedReason(failure)) return failure;
  const detail = describeFailure(failure);
  const errorType = typeByStatus(step, failure);
  const sanitised = { ...failure, errorType, errorMessage: `${step.name} ${detail}` };
  return isRefusedSession(step, failure) ? { ...sanitised, authRejected: true } : sanitised;
}
var RunStep_failure_default = sanitiseStepFailure;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.fire.ts
function toBusOpts(fire) {
  const { extraHeaders, query, onSetCookie, policy } = fire;
  return { extraHeaders, query, onSetCookie, policy };
}
async function firePost(args, fire, target) {
  const opts = toBusOpts(fire);
  return args.bus.apiPost(target, fire.body, opts);
}
async function fireGet(args, fire, target) {
  const opts = toBusOpts(fire);
  return args.bus.apiGet(target, opts);
}
var FIRE_BY_METHOD = { POST: firePost, GET: fireGet };
async function fireStep(args, fire, target) {
  const method = args.step.method ?? "POST";
  return FIRE_BY_METHOD[method](args, fire, target);
}
var RunStep_fire_default = fireStep;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Captures/RunStep.classify.captures.ts
function onlyKeyOf(value) {
  if (!isPlainObject(value)) return false;
  const keys = Object.keys(value);
  return keys.length === 1 ? keys[0] : false;
}
function integerOf(value, range) {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) return false;
  if (value < range.min || value > range.max) return false;
  return String(value);
}
function captureText2(value, capture) {
  if (capture.onlyKey === true) return onlyKeyOf(value);
  if (capture.integer !== void 0) return integerOf(value, capture.integer);
  return typeof value === "string" ? value : false;
}
function refuse4(input, slot, reason) {
  return fail("GENERIC" /* Generic */, `${input.stepName} answer capture ${slot} ${reason}`);
}
function readCapture(input, entry) {
  const [slot, capture] = entry;
  const found = resolveFirst(input.resp, capture.pointer);
  if (!isOk(found)) return refuse4(input, slot, "missing");
  const text = captureText2(found.value, capture);
  if (text === false || !isSafeText(text, capture.maxChars)) return refuse4(input, slot, "invalid");
  return succeed({ [slot]: text });
}
function isRefused3(verdict) {
  return !isOk(verdict);
}
function readCaptures(input, matched) {
  const entries = Object.entries(matched.captures ?? {});
  const verdicts = entries.map((entry) => readCapture(input, entry));
  const refused2 = verdicts.find(isRefused3);
  if (refused2) return refused2;
  const slots = verdicts.filter(isOk).map((verdict) => verdict.value);
  const captured = slots.reduce((carry, slot) => ({ ...carry, ...slot }), {});
  return succeed(captured);
}
var RunStep_classify_captures_default = readCaptures;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.classify.shape.ts
var MAX_DEPTH = 6;
var MAX_ENTRIES = 64;
var CUT = "...";
function takeEntries(count, budget) {
  const kept = Math.min(count, budget.left);
  budget.left -= kept;
  return kept;
}
function deeper(walk2) {
  return { depth: walk2.depth + 1, budget: walk2.budget };
}
function printedKey(index) {
  return `<key:${String(index)}>`;
}
function shapeItems(items, walk2) {
  if (walk2.depth >= MAX_DEPTH) return `array(${String(items.length)})`;
  const kept = takeEntries(items.length, walk2.budget);
  const child2 = deeper(walk2);
  const shown = items.slice(0, kept).map((item) => shapeOf(item, child2));
  if (kept === items.length) return shown;
  return [...shown, `${CUT}+${String(items.length - kept)}`];
}
function cutEntries(total, kept) {
  if (total === kept) return [];
  return [[CUT, `+${String(total - kept)}`]];
}
function entryOf(object, child2) {
  return (key, index) => {
    const shape = shapeOf(object[key], child2);
    return [printedKey(index), shape];
  };
}
function shapeKeys(object, walk2) {
  const keys = Object.keys(object);
  if (walk2.depth >= MAX_DEPTH) return `object(${String(keys.length)})`;
  const kept = takeEntries(keys.length, walk2.budget);
  const child2 = deeper(walk2);
  const toEntry = entryOf(object, child2);
  const shown = keys.slice(0, kept).map((key, index) => toEntry(key, index));
  const cut = cutEntries(keys.length, kept);
  return Object.fromEntries([...shown, ...cut]);
}
function shapeOf(value, walk2) {
  if (Array.isArray(value)) return shapeItems(value, walk2);
  if (isPlainObject(value)) return shapeKeys(value, walk2);
  return value === null ? "null" : typeof value;
}
function answerShape(value) {
  const walk2 = { depth: 0, budget: { left: MAX_ENTRIES } };
  return shapeOf(value, walk2);
}
var RunStep_classify_shape_default = answerShape;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.classify.ts
var LOG6 = getDebug(import.meta.url);
function isCaseMatch(resp, answerCase) {
  return answerCase.when.every((check) => passesCheck(resp, check));
}
function refuseAnswer(input, matched) {
  const verdict = matched.length === 0 ? "unrecognized" : "ambiguous";
  const shape = RunStep_classify_shape_default(input.resp);
  const matchedCases = matched.map((answerCase) => answerCase.name);
  const message = `[classify] answer ${verdict}`;
  LOG6.debug({ stepName: input.stepName, matchedCases, shape, message });
  return fail("GENERIC" /* Generic */, `${input.stepName} answer ${verdict}`);
}
function applyCase(input, matched) {
  if (matched.fail !== void 0) {
    return fail(matched.fail, `${input.stepName} answer ${matched.name}`);
  }
  const captured = RunStep_classify_captures_default(input, matched);
  if (!isOk(captured)) return captured;
  return succeed({ ...captured.value, [input.classifier.into]: matched.name });
}
function classifyAnswer(step, resp) {
  const classifier = step.classify;
  if (classifier === void 0) return succeed({});
  const input = { stepName: step.name, classifier, resp };
  const matched = classifier.cases.filter((answerCase) => isCaseMatch(resp, answerCase));
  if (matched.length !== 1) return refuseAnswer(input, matched);
  return applyCase(input, matched[0]);
}
var RunStep_classify_default = classifyAnswer;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.outcome.ts
function scalarCode(value) {
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "string" && value !== "") return value;
  return false;
}
function readOutcomeCode(resp, pointer) {
  const walked2 = walkPointer(resp, pointer);
  if (!isOk(walked2)) return false;
  return scalarCode(walked2.value);
}
function judgeCode(name, outcome, code) {
  if (outcome.successCodes.includes(code)) return succeed(true);
  const failureMap = outcome.failureMap;
  const isMapped = Object.hasOwn(failureMap, code);
  if (!isMapped) return fail(outcome.defaultFailure, `${name} outcome unmapped`);
  const errorType = failureMap[code] ?? outcome.defaultFailure;
  return fail(errorType, `${name} outcome ${code}`);
}
function lowerCode(code) {
  return code.toLowerCase();
}
function caselessOutcome(outcome) {
  const successCodes = outcome.successCodes.map(lowerCode);
  const entries = Object.entries(outcome.failureMap);
  const lowered = entries.map(([code, type]) => [
    lowerCode(code),
    type
  ]);
  const failureMap = Object.fromEntries(lowered);
  return { ...outcome, successCodes, failureMap };
}
function judgeStepOutcome(step, resp) {
  const outcome = step.outcome;
  if (outcome === void 0) return succeed(true);
  const code = readOutcomeCode(resp, outcome.codePointer);
  if (code === false) return fail(outcome.defaultFailure, `${step.name} outcome missing`);
  if (outcome.caseInsensitive !== true) return judgeCode(step.name, outcome, code);
  const caseless = caselessOutcome(outcome);
  const lowered = lowerCode(code);
  return judgeCode(step.name, caseless, lowered);
}
var RunStep_outcome_default = judgeStepOutcome;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.judge.ts
function judgeAnswer(step, resp) {
  const judged = RunStep_outcome_default(step, resp);
  if (!isOk(judged)) return judged;
  return RunStep_classify_default(step, resp);
}
var RunStep_judge_default = judgeAnswer;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Crypto/SealTail.ts
var BARE_RESERVED = /[!'()*~]/g;
var SOURCE_INVALID = "seal source invalid";
function codeUnitAt(text, index) {
  const point = text.at(index)?.codePointAt(0);
  return Number(point);
}
function escapeReserved(char) {
  const code = codeUnitAt(char, 0);
  return `%${code.toString(16)}`;
}
function xorWithSeed(source, seed) {
  const codes = Array.from(
    { length: source.length },
    (_, index) => codeUnitAt(source, index) ^ codeUnitAt(seed, index % seed.length)
  );
  return String.fromCodePoint(...codes);
}
function tryEncode(masked) {
  try {
    return encodeURIComponent(masked);
  } catch {
    return false;
  }
}
function sealTail(source, seed) {
  const masked = xorWithSeed(source, seed);
  const encoded = tryEncode(masked);
  if (encoded === false) return fail("GENERIC" /* Generic */, SOURCE_INVALID);
  const tail = encoded.replaceAll(BARE_RESERVED, escapeReserved);
  return succeed(tail);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Crypto/SealRsaBlockXor.ts
var HEX_MODULUS = /^[\da-f]{128,2048}$/i;
var ODD_HEX = /[13579bdf]$/i;
var MIN_MODULUS_BITS = 512;
var MAX_SOURCE_CHARS = 256;
var KEY_INVALID2 = "seal key invalid";
function drawChar(alphabet) {
  const index = randomInt(alphabet.length);
  return alphabet[index];
}
function randomSeed(params) {
  const picks = Array.from({ length: params.seedLength }, () => {
    return drawChar(params.seedAlphabet);
  });
  return picks.join("");
}
function isModulusText(modulusHex) {
  if (!HEX_MODULUS.test(modulusHex) || modulusHex.length % 2 !== 0) return false;
  return ODD_HEX.test(modulusHex);
}
function evenHex(value) {
  const hex = value.toString(16);
  return hex.length % 2 === 0 ? hex : `0${hex}`;
}
function jwkOf(modulusHex, exponent) {
  const exponentHex = evenHex(exponent);
  const modulus = Buffer.from(modulusHex, "hex");
  const publicExponent = Buffer.from(exponentHex, "hex");
  return { kty: "RSA", n: modulus.toString("base64url"), e: publicExponent.toString("base64url") };
}
function tryPublicKey(jwk) {
  try {
    return createPublicKey({ format: "jwk", key: jwk });
  } catch {
    return false;
  }
}
function publicKeyOf(modulusHex, exponent) {
  if (!isModulusText(modulusHex)) return fail("GENERIC" /* Generic */, KEY_INVALID2);
  const jwk = jwkOf(modulusHex, exponent);
  const key = tryPublicKey(jwk);
  const bits = key === false ? 0 : key.asymmetricKeyDetails?.modulusLength ?? 0;
  if (key === false || bits < MIN_MODULUS_BITS) return fail("GENERIC" /* Generic */, KEY_INVALID2);
  return succeed(key);
}
function chunksOf(text, size) {
  const count = Math.ceil(text.length / size);
  return Array.from({ length: count }, (_, index) => {
    return text.slice(index * size, (index + 1) * size);
  });
}
function encryptBlock(key, chunk) {
  const plain = Buffer.from(chunk, "ascii");
  const cipher = publicEncrypt({ key, padding: constants.RSA_PKCS1_PADDING }, plain);
  return cipher.toString("hex");
}
function tryEnvelope(key, seed, params) {
  try {
    const chunks = chunksOf(params.prefix + seed, params.blockChars);
    const blocks = chunks.map((chunk) => encryptBlock(key, chunk));
    return blocks.join(params.blockSeparator) + params.envelopeTerminator;
  } catch {
    return false;
  }
}
function toBase64Url(text) {
  const bytes = Buffer.from(text, "utf8");
  const standard = bytes.toString("base64");
  return standard.replaceAll("+", "-").replaceAll("/", "_");
}
function sealWithKey(key, input, seed) {
  const envelope = tryEnvelope(key, seed, input.params);
  if (envelope === false) return fail("GENERIC" /* Generic */, KEY_INVALID2);
  const tail = sealTail(input.source, seed);
  if (!isOk(tail)) return tail;
  const sealed2 = toBase64Url(envelope + tail.value);
  return succeed(sealed2);
}
function sealRsaBlockXor(input, drawSeed = randomSeed) {
  const isSized = input.source.length > 0 && input.source.length <= MAX_SOURCE_CHARS;
  if (!isSized) return fail("GENERIC" /* Generic */, SOURCE_INVALID);
  const keyProc = publicKeyOf(input.modulusHex, input.params.exponent);
  if (!isOk(keyProc)) return keyProc;
  const seed = drawSeed(input.params);
  return sealWithKey(keyProc.value, input, seed);
}
var SealRsaBlockXor_default = sealRsaBlockXor;
var PEM_PUBLIC_KEY = "-----BEGIN PUBLIC KEY-----";
var PEM_RSA_PUBLIC_KEY = "-----BEGIN RSA PUBLIC KEY-----";
var MAX_KEY_CHARS = 16384;
var KEY_INVALID3 = "seal key invalid";
var UNENCODABLE = "seal unencodable";
function parsedKey(keyText) {
  const isPem = keyText.includes(PEM_PUBLIC_KEY) || keyText.includes(PEM_RSA_PUBLIC_KEY);
  if (isPem) return createPublicKey(keyText);
  const compact = keyText.replaceAll(/\s/gu, "");
  const der = Buffer.from(compact, "base64");
  if (der.length === 0 || der.toString("base64") !== compact) return false;
  return createPublicKey({ key: der, format: "der", type: "spki" });
}
function tryParsedKey(keyText) {
  try {
    return parsedKey(keyText);
  } catch {
    return false;
  }
}
function importSealKey(keyText) {
  if (keyText.length > MAX_KEY_CHARS) return fail("GENERIC" /* Generic */, KEY_INVALID3);
  const key = tryParsedKey(keyText);
  if (key === false || key.asymmetricKeyType !== "rsa") {
    return fail("GENERIC" /* Generic */, KEY_INVALID3);
  }
  return succeed(key);
}
function isLatin12(source) {
  return Buffer.from(source, "latin1").toString("latin1") === source;
}
function tryEncrypt(key, plain) {
  try {
    const sealed2 = publicEncrypt({ key, padding: constants.RSA_PKCS1_PADDING }, plain);
    return sealed2.toString("base64");
  } catch {
    return false;
  }
}
function sealRsaPkcs1(key, source) {
  if (source.length === 0) return fail("GENERIC" /* Generic */, SOURCE_INVALID);
  if (!isLatin12(source)) return fail("GENERIC" /* Generic */, UNENCODABLE);
  const plain = Buffer.from(source, "latin1");
  const sealed2 = tryEncrypt(key, plain);
  if (sealed2 === false) return fail("GENERIC" /* Generic */, SOURCE_INVALID);
  return succeed(sealed2);
}
function sealField(field, sealing) {
  const source = sealing.refText(field.sourceRef);
  if (source === false) return fail("GENERIC" /* Generic */, SOURCE_INVALID);
  const sealed2 = sealRsaPkcs1(sealing.key, source);
  if (!isOk(sealed2)) return sealed2;
  return succeed({ writeTo: field.writeTo, value: sealed2.value });
}
function nextPlan(plan, field, sealing) {
  if (!isOk(plan)) return plan;
  const write = sealField(field, sealing);
  if (!isOk(write)) return write;
  return succeed([...plan.value, write.value]);
}
function importRefKey(keyRef, refText) {
  const keyText = refText(keyRef);
  if (keyText === false) return fail("GENERIC" /* Generic */, KEY_INVALID3);
  return importSealKey(keyText);
}
function planRsaPkcs1(seal, refText) {
  const key = importRefKey(seal.keyRef, refText);
  if (!isOk(key)) return key;
  const sealing = { key: key.value, refText };
  const empty = succeed([]);
  return seal.fields.reduce((plan, field) => nextPlan(plan, field, sealing), empty);
}
var SealRsaPkcs1_default = planRsaPkcs1;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Crypto/SealKinds.ts
function planBlockXor(seal, refText) {
  const modulusHex = refText(seal.modulusRef);
  if (modulusHex === false) return fail("GENERIC" /* Generic */, "seal key invalid");
  const source = refText(seal.sourceRef);
  if (source === false) return fail("GENERIC" /* Generic */, SOURCE_INVALID);
  const sealed2 = SealRsaBlockXor_default({ source, modulusHex, params: seal.params });
  if (!isOk(sealed2)) return sealed2;
  return succeed([{ writeTo: seal.writeTo, value: sealed2.value }]);
}
var SEAL_PLANNERS = {
  "rsa-pkcs1-block-xor": planBlockXor,
  "rsa-pkcs1-v15": SealRsaPkcs1_default
};
function planSeal(seal, refText) {
  const planner = SEAL_PLANNERS[seal.kind];
  return planner(seal, refText);
}
var SealKinds_default = planSeal;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Signing/RunStepBodySigning.pointer.ts
var INVALID_INDEX = "writeAtPointer: invalid array index";
var INVALID_SEGMENT = "writeAtPointer: invalid pointer segment";
function isDocContainer(value) {
  return value !== null && typeof value === "object";
}
function isWritableSlot(cursor, key) {
  if (!Array.isArray(cursor)) return true;
  const index = Number(key);
  return Number.isInteger(index) && index >= 0 && index < cursor.length && String(index) === key;
}
function decodePointerSegments(pointer) {
  if (!pointer.startsWith("/")) return [];
  const raw = pointer.slice(1).split("/");
  return raw.map((p) => {
    const decodedSlash = p.replaceAll("~1", "/");
    return decodedSlash.replaceAll("~0", "~");
  });
}
function pickOrCreateChild(parent, key) {
  const existing = Array.isArray(parent) ? parent[Number(key)] : parent[key];
  if (isDocContainer(existing)) return existing;
  const fresh = {};
  Object.assign(parent, { [key]: fresh });
  return fresh;
}
function writeFinalSegment(args, key) {
  Object.assign(args.cursor, { [key]: args.value });
  return succeed(args.root);
}
function descendAndWrite(args) {
  const [head, ...tail] = args.parts;
  if (head === "__proto__") return fail("GENERIC" /* Generic */, INVALID_SEGMENT);
  if (!isWritableSlot(args.cursor, head)) return fail("GENERIC" /* Generic */, INVALID_INDEX);
  if (tail.length === 0) return writeFinalSegment(args, head);
  const next = pickOrCreateChild(args.cursor, head);
  return descendAndWrite({ cursor: next, parts: tail, value: args.value, root: args.root });
}
function writeAtPointer(doc, pointer, value) {
  const parts = decodePointerSegments(pointer);
  if (parts.length === 0) {
    return fail("GENERIC" /* Generic */, `writeAtPointer: invalid pointer: ${pointer}`);
  }
  return descendAndWrite({ cursor: doc, parts, value, root: doc });
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Signing/RunStep.seal.ts
var INVALID_SEAL_TARGET = "seal writeTo invalid";
function writeSealed(body, write) {
  if (!isOk(body)) return body;
  return writeExistingSeal(body.value, write.writeTo, write.value);
}
function writeExistingSeal(body, pointer, value) {
  const resolved = walkPointer(body, pointer);
  const invalid = fail("GENERIC" /* Generic */, INVALID_SEAL_TARGET);
  if (!isOk(resolved)) return invalid;
  const written = writeAtPointer(body, pointer, value);
  return isOk(written) ? written : invalid;
}
function sealRefReader(scope) {
  return (ref) => resolveRefText(ref, scope);
}
function isPlainSealRecord(value) {
  const prototype = Object.getPrototypeOf(value);
  if (prototype === null) return true;
  if (typeof prototype !== "object") return false;
  return Object.getPrototypeOf(prototype) === null;
}
function cloneSealList(values, ancestors) {
  return values.map((value) => cloneSealValue(value, ancestors));
}
function cloneSealRecord(value, ancestors) {
  const copied = Object.entries(value).map(([key, child2]) => {
    const clone = cloneSealValue(child2, ancestors);
    return [key, clone];
  });
  return Object.fromEntries(copied);
}
function detachClone(value, ancestors) {
  if (Array.isArray(value)) return cloneSealList(value, ancestors);
  if (isPlainSealRecord(value)) return cloneSealRecord(value, ancestors);
  return value;
}
function cloneDetached(value, ancestors) {
  if (ancestors.has(value)) throw new TypeError(INVALID_SEAL_TARGET);
  ancestors.add(value);
  const clone = detachClone(value, ancestors);
  ancestors.delete(value);
  return clone;
}
function cloneSealContainer(value, ancestors) {
  if (Array.isArray(value)) return cloneSealList(value, ancestors);
  if (isPlainSealRecord(value)) return cloneSealRecord(value, ancestors);
  const cloned = structuredClone(value);
  return cloneDetached(cloned, ancestors);
}
function cloneSealValue(value, ancestors) {
  if (value === null || typeof value !== "object") return structuredClone(value);
  if (ancestors.has(value)) throw new TypeError(INVALID_SEAL_TARGET);
  ancestors.add(value);
  const clone = cloneSealContainer(value, ancestors);
  ancestors.delete(value);
  return clone;
}
function cloneSealBody(body) {
  const invalid = fail("GENERIC" /* Generic */, INVALID_SEAL_TARGET);
  try {
    const ancestors = /* @__PURE__ */ new WeakSet();
    const clone = cloneSealValue(body, ancestors);
    return isRecordValue(clone) ? succeed(clone) : invalid;
  } catch {
    return invalid;
  }
}
function applySealPlan(body, writes) {
  const unsealed = cloneSealBody(body);
  return writes.reduce(
    (bodySoFar, sealed2) => writeSealed(bodySoFar, sealed2),
    unsealed
  );
}
function applySeal(step, prepared) {
  if (step.seal === void 0) return succeed(prepared);
  const refText = sealRefReader(prepared.scope);
  const plan = SealKinds_default(step.seal, refText);
  if (!isOk(plan)) return fail("GENERIC" /* Generic */, `${step.name} ${plan.errorMessage}`);
  const written = applySealPlan(prepared.body, plan.value);
  if (!isOk(written)) return fail("GENERIC" /* Generic */, `${step.name} ${INVALID_SEAL_TARGET}`);
  return succeed({ body: written.value, scope: prepared.scope });
}
var RunStep_seal_default = applySeal;
var AES_256_KEY_BYTES = 32;
var AES_CBC_IV_BYTES = 16;
var SYMMETRIC_CIPHER_SPECS = Object.freeze({
  "AES-CBC-PKCS7": Object.freeze({ family: "aes", keyBits: 256, mode: "cbc" })
});
function opensslAlgoName(spec) {
  const keyBits = String(spec.keyBits);
  return `${spec.family}-${keyBits}-${spec.mode}`;
}
function validateAes256Key(keyBytes) {
  if (keyBytes.length === AES_256_KEY_BYTES) return succeed(true);
  const expected = String(AES_256_KEY_BYTES);
  const got = String(keyBytes.length);
  return fail(
    "GENERIC" /* Generic */,
    `AES-256-CBC key length must be ${expected} bytes; got ${got}`
  );
}
function validateAesCbcIv(ivBytes) {
  if (ivBytes.length === AES_CBC_IV_BYTES) return succeed(true);
  const expected = String(AES_CBC_IV_BYTES);
  const got = String(ivBytes.length);
  return fail("GENERIC" /* Generic */, `AES-CBC iv length must be ${expected} bytes; got ${got}`);
}
function validateKeyAndIv(keyBytes, ivBytes) {
  const keyOutcome = validateAes256Key(keyBytes);
  if (!keyOutcome.success) return keyOutcome;
  return validateAesCbcIv(ivBytes);
}
function encryptBytes(plaintext, keyBytes, ivBytes) {
  const algo = opensslAlgoName(SYMMETRIC_CIPHER_SPECS["AES-CBC-PKCS7"]);
  const cipher = createCipheriv(algo, keyBytes, ivBytes);
  const plaintextBuf = Buffer.from(plaintext, "utf8");
  const part1 = cipher.update(plaintextBuf);
  const part2 = cipher.final();
  return Buffer.concat([part1, part2]);
}
function signAesCbcPkcs7(args) {
  const validation = validateKeyAndIv(args.keyBytes, args.ivBytes);
  if (!validation.success) return validation;
  const ciphertext = encryptBytes(args.plaintext, args.keyBytes, args.ivBytes);
  const base64 = ciphertext.toString("base64");
  const postfix = args.outputPostfix ?? "";
  return succeed(`${base64}${postfix}`);
}
var AesSymmetricSigner_default = signAesCbcPkcs7;
var IV_BYTES2 = 16;
var AES_KEY_BYTES = 32;
function freshIvHex() {
  const bytes = randomBytes(IV_BYTES2);
  return bytes.toString("hex");
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Signing/RunStepBodySigning.refs.ts
var REF_MISS = "";
function stripCarryPrefix(ref) {
  const prefix = "carry.";
  if (!ref.startsWith(prefix)) {
    return fail("GENERIC" /* Generic */, `expected carry-ref, got: ${ref}`);
  }
  const slot = ref.slice(prefix.length);
  return succeed(slot);
}
function resolveDottedPath(root, path5) {
  const segments = path5.split(".");
  return segments.reduce((cursor, seg) => {
    if (cursor === null || typeof cursor !== "object") return REF_MISS;
    return cursor[seg];
  }, root);
}
function resolveCarryRef(ref, scope) {
  const slot = ref.slice("carry.".length);
  const value = scope.carry[slot];
  return typeof value === "string" ? value : REF_MISS;
}
function resolveConfigRef(ref, scope) {
  const path5 = ref.slice("config.".length);
  const value = resolveDottedPath(scope.config, path5);
  return typeof value === "string" ? value : REF_MISS;
}
function resolveRefValue(ref, scope) {
  if (ref.startsWith("carry.")) return resolveCarryRef(ref, scope);
  if (ref.startsWith("config.")) return resolveConfigRef(ref, scope);
  return REF_MISS;
}
function resolveKeyBytes(ref, scope) {
  const value = resolveRefValue(ref, scope);
  if (value.length === 0) {
    return fail("GENERIC" /* Generic */, `cryptoField: keyRef '${ref}' missing or non-string`);
  }
  const raw = Buffer.from(value, "utf8");
  const truncated = raw.subarray(0, AES_KEY_BYTES);
  return succeed(truncated);
}
function resolveIvBytes(ref, scope) {
  const value = resolveRefValue(ref, scope);
  if (value.length === 0) {
    return fail("GENERIC" /* Generic */, `cryptoField: ivRef '${ref}' missing or non-string`);
  }
  const bytes = Buffer.from(value, "hex");
  return succeed(bytes);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Signing/RunStepBodySigning.cryptofield.ts
function resolveCryptoFieldKeyIv(cryptoField, scope) {
  const keyProc = resolveKeyBytes(cryptoField.keyRef, scope);
  if (!isOk(keyProc)) return keyProc;
  const ivProc = resolveIvBytes(cryptoField.ivRef, scope);
  if (!isOk(ivProc)) return ivProc;
  return succeed({ keyBytes: keyProc.value, ivBytes: ivProc.value });
}
function scrubFromCarry(scope, slot) {
  const carryEntries = Object.entries(scope.carry).filter(([k]) => k !== slot);
  const filtered = Object.fromEntries(carryEntries);
  return { ...scope, carry: filtered };
}
function buildEncryptInputs(args, keyIv) {
  return {
    plaintext: args.plaintext,
    keyBytes: keyIv.keyBytes,
    ivBytes: keyIv.ivBytes,
    outputPostfix: args.cryptoField.outputPostfix
  };
}
function writeAndScrub(args, signed) {
  const body = structuredClone(args.body);
  const writeProc = writeAtPointer(body, args.cryptoField.writeTo, signed);
  if (!isOk(writeProc)) return writeProc;
  const nextScope = scrubFromCarry(args.scope, args.cryptoField.scrubFromCarry);
  return succeed({ body: writeProc.value, scope: nextScope });
}
function encryptAndWrite(args) {
  const keyIvProc = resolveCryptoFieldKeyIv(args.cryptoField, args.scope);
  if (!isOk(keyIvProc)) return keyIvProc;
  const inputs = buildEncryptInputs(args, keyIvProc.value);
  const signed = AesSymmetricSigner_default(inputs);
  if (!isOk(signed)) return signed;
  return writeAndScrub(args, signed.value);
}
function resolvePlaintext(scope, intoCarryField) {
  const value = scope.carry[intoCarryField];
  if (typeof value !== "string") {
    const msg = `cryptoField: carry.${intoCarryField} missing or non-string`;
    return fail("GENERIC" /* Generic */, msg);
  }
  return succeed(value);
}
function buildEncryptAndWriteArgs(args, cryptoField, plaintext) {
  return { cryptoField, plaintext, ...args };
}
function resolveHook(args) {
  const hook = args.step.preHook;
  const cryptoField = hook?.cryptoField;
  if (hook === void 0 || cryptoField === void 0) {
    return fail("GENERIC" /* Generic */, "noop");
  }
  return succeed({ cryptoField, intoCarryField: hook.intoCarryField });
}
function applyCryptoField(args) {
  const hookProc = resolveHook(args);
  if (!isOk(hookProc)) return succeed({ body: args.body, scope: args.scope });
  const plaintextProc = resolvePlaintext(args.scope, hookProc.value.intoCarryField);
  if (!isOk(plaintextProc)) return plaintextProc;
  const { cryptoField } = hookProc.value;
  const encryptArgs = buildEncryptAndWriteArgs(args, cryptoField, plaintextProc.value);
  return encryptAndWrite(encryptArgs);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Signing/RunStepBodySigning.prime.ts
function writeCryptoIvSlot(args) {
  const slotProc = stripCarryPrefix(args.cryptoField.ivRef);
  if (!isOk(slotProc)) return false;
  const slot = slotProc.value;
  if (slot in args.carry) return true;
  args.carry[slot] = freshIvHex();
  return true;
}
function primeAesSignerIv(carry, signer) {
  if (signer?.algorithm === "AES-CBC-PKCS7") {
    carry[signer.ivCarrySlot] = freshIvHex();
  }
  return true;
}
function primeCryptoFieldIv(carry, step) {
  const cryptoField = step.preHook?.cryptoField;
  if (cryptoField !== void 0) {
    writeCryptoIvSlot({ cryptoField, carry });
  }
  return true;
}
function primeStepCarry(scope, step) {
  const nowMs = Date.now();
  const tsMs = String(nowMs);
  const carry = { ...scope.carry, tsMs };
  primeAesSignerIv(carry, scope.config.signer);
  primeCryptoFieldIv(carry, step);
  return { ...scope, carry };
}
var RunStepBodySigning_prime_default = primeStepCarry;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Crypto/GenericCanonicalStringBuilder.ts
var TS_MS_SLOT = "tsMs";
var DEVICE_ID_SLOT = "deviceId16Hex";
function compareLocale(a, b) {
  const result = a.localeCompare(b);
  if (result < 0) return -1;
  if (result > 0) return 1;
  return 0;
}
function sortQuery(pathAndQuery) {
  const qi = pathAndQuery.indexOf("?");
  if (qi < 0) return pathAndQuery;
  const path5 = pathAndQuery.slice(0, qi);
  const query = pathAndQuery.slice(qi + 1);
  const params = query.split("&");
  const sorted = [...params].sort(compareLocale);
  const joined2 = sorted.join("&");
  return `${path5}?${joined2}`;
}
function pathAndQueryResolver(args) {
  if (args.canonical.sortQueryParams) return sortQuery(args.pathAndQuery);
  return args.pathAndQuery;
}
function clientVersionResolver(args) {
  return args.canonical.clientVersion;
}
function bodyJsonResolver(args) {
  return args.bodyJson;
}
function readCarryString(args, slot) {
  const carry = args.carry;
  if (carry === void 0) return "";
  const raw = carry[slot];
  if (typeof raw === "string") return raw;
  if (typeof raw === "number") return String(raw);
  return "";
}
function tsMsResolver(args) {
  return readCarryString(args, TS_MS_SLOT);
}
function deviceIdResolver(args) {
  return readCarryString(args, DEVICE_ID_SLOT);
}
var PART_RESOLVERS = {
  pathAndQuery: pathAndQueryResolver,
  clientVersion: clientVersionResolver,
  bodyJson: bodyJsonResolver,
  tsMs: tsMsResolver,
  deviceId: deviceIdResolver
};
function escapePart(raw, canonical2) {
  return raw.replaceAll(canonical2.escapeFrom, canonical2.escapeTo);
}
function resolvePart(part, args) {
  const resolver = PART_RESOLVERS[part];
  if (resolver === void 0) {
    return fail("GENERIC" /* Generic */, `unknown canonical part: ${part}`);
  }
  const raw = resolver(args);
  const escaped = escapePart(raw, args.canonical);
  return succeed(escaped);
}
function reducePart(args, acc, part) {
  if (!acc.success) return acc;
  const next = resolvePart(part, args);
  if (!next.success) return next;
  return succeed([...acc.value, next.value]);
}
function buildCanonical(args) {
  const seed = succeed([]);
  const outcome = args.canonical.parts.reduce(
    (acc, part) => reducePart(args, acc, part),
    seed
  );
  if (!outcome.success) return outcome;
  const joined2 = outcome.value.join(args.canonical.separator);
  return succeed(joined2);
}
var GenericCanonicalStringBuilder_default = buildCanonical;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Signing/RunStepBodySigning.signature.ts
function buildAesCanonical(args) {
  const bodyJson = JSON.stringify(args.body);
  return GenericCanonicalStringBuilder_default({
    canonical: args.signer.canonical,
    pathAndQuery: args.pathAndQuery,
    bodyJson,
    carry: args.scope.carry
  });
}
function resolveSignerIv(signer, scope) {
  const ivHex = scope.carry[signer.ivCarrySlot];
  if (typeof ivHex !== "string") {
    return fail("GENERIC" /* Generic */, `signer: carry.${signer.ivCarrySlot} missing`);
  }
  const ivBytes = Buffer.from(ivHex, "hex");
  return succeed(ivBytes);
}
function resolveSignerInputs(args) {
  const canonicalProc = buildAesCanonical(args);
  if (!isOk(canonicalProc)) return canonicalProc;
  const keyProc = resolveKeyBytes(args.signer.keyRef, args.scope);
  if (!isOk(keyProc)) return keyProc;
  const ivProc = resolveSignerIv(args.signer, args.scope);
  if (!isOk(ivProc)) return ivProc;
  const out = { canonical: canonicalProc.value, keyBytes: keyProc.value, ivBytes: ivProc.value };
  return succeed(out);
}
function performAesSign(args) {
  return AesSymmetricSigner_default({
    plaintext: args.inputs.canonical,
    keyBytes: args.inputs.keyBytes,
    ivBytes: args.inputs.ivBytes,
    outputPostfix: args.signer.outputPostfix
  });
}
function signAndWrite(args) {
  const inputsProc = resolveSignerInputs(args);
  if (!isOk(inputsProc)) return inputsProc;
  const signed = performAesSign({ inputs: inputsProc.value, signer: args.signer });
  if (!isOk(signed)) return signed;
  const body = structuredClone(args.body);
  return writeAtPointer(body, args.signer.bodySignatureField, signed.value);
}
function makeSignAndWriteArgs(args, signer) {
  return { signer, body: args.body, scope: args.scope, pathAndQuery: args.pathAndQuery };
}
function attachBodySignature(args) {
  const signer = args.scope.config.signer;
  if (signer === void 0) return succeed(args.body);
  if (signer.algorithm !== "AES-CBC-PKCS7") return succeed(args.body);
  const swArgs = makeSignAndWriteArgs(args, signer);
  return signAndWrite(swArgs);
}
var RunStepBodySigning_signature_default = attachBodySignature;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.cookies.ts
function bindJarSink(jar) {
  return (cookies) => jar.add(cookies);
}
function buildOnSetCookie(args) {
  if (!args.step.cookieJar) return false;
  if (args.cookieJar === void 0) return false;
  return bindJarSink(args.cookieJar);
}
var RunStep_cookies_default = buildOnSetCookie;
var DSA_ENCODING_MAP = {
  DER: "der",
  JOSE: "ieee-p1363"
};
function dsaEncodingFor(encoding) {
  const mapped = DSA_ENCODING_MAP[encoding];
  if (mapped === void 0) {
    return fail("GENERIC" /* Generic */, `unsupported signer encoding: ${encoding}`);
  }
  return succeed(mapped);
}
function runSha256Sign(bytes, keypair, dsaEnc) {
  const signer = createSign("SHA256");
  signer.update(bytes);
  const sig = signer.sign({ key: keypair.privateKey, dsaEncoding: dsaEnc });
  return sig.toString("base64");
}
function signBytes(bytes, keypair, encoding) {
  const dsaEnc = dsaEncodingFor(encoding);
  if (!dsaEnc.success) return dsaEnc;
  const sigBase64 = runSha256Sign(bytes, keypair, dsaEnc.value);
  return succeed(sigBase64);
}
function assembleHeaderValue(sigB64, keypair, config) {
  const schemeStr = String(config.schemeTag);
  return `data:${sigB64};key-id:${keypair.keyIdHex};scheme:${schemeStr}`;
}
function signCanonical(bytes, keypair, config) {
  const sigB64 = signBytes(bytes, keypair, config.encoding);
  if (!sigB64.success) return sigB64;
  const headerValue = assembleHeaderValue(sigB64.value, keypair, config);
  return succeed(headerValue);
}
var GenericCryptoSigner_default = signCanonical;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.headers.ts
function computeSignerHeader(args) {
  const canonicalProc = GenericCanonicalStringBuilder_default({
    canonical: args.signer.canonical,
    pathAndQuery: args.input.pathAndQuery,
    bodyJson: args.input.bodyJson
  });
  if (!isOk(canonicalProc)) return canonicalProc;
  const bytes = Buffer.from(canonicalProc.value, "utf8");
  return GenericCryptoSigner_default(bytes, args.input.keypair, args.signer);
}
function withoutHeader(headers, name) {
  const lower = name.toLowerCase();
  const kept = Object.entries(headers).filter(([key]) => key.toLowerCase() !== lower);
  return Object.fromEntries(kept);
}
function applyCookieHeader(out, args) {
  if (!args.step.cookieJar) return out;
  if (args.cookieJar === void 0) return out;
  const h = args.cookieJar.header();
  if (h.length === 0) return out;
  const kept = withoutHeader(out, "Cookie");
  return { ...kept, Cookie: h };
}
function attachWithKeypair(opts) {
  const { args, signer, keypair } = opts;
  const { pathAndQuery, bodyJson } = args.assembly;
  const input = { pathAndQuery, bodyJson, keypair };
  const sigProc = computeSignerHeader({ signer, input });
  if (!isOk(sigProc)) return sigProc;
  const kept = withoutHeader(args.out, signer.headerName);
  return succeed({ ...kept, [signer.headerName]: sigProc.value });
}
function attachSignerHeader(args) {
  const signer = args.args.scope.config.signer;
  if (signer === void 0 || signer.algorithm === "AES-CBC-PKCS7") return succeed(args.out);
  const keypair = args.args.signingKeypair;
  if (keypair === void 0) {
    return fail("GENERIC" /* Generic */, "signer configured but no signing keypair in scope");
  }
  return attachWithKeypair({ args, signer, keypair });
}
function headerText(value) {
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}
function setStepHeader(acc, entry, scope) {
  if (!isOk(acc)) return acc;
  const [name, template] = entry;
  const valueProc = GenericBodyTemplate_default(template, scope);
  if (!isOk(valueProc)) return valueProc;
  const kept = withoutHeader(acc.value, name);
  const text = headerText(valueProc.value);
  return succeed({ ...kept, [name]: text });
}
function applyStepHeaders(seeded, args) {
  const entries = Object.entries(args.step.headers ?? {});
  const start = succeed({ ...seeded });
  return entries.reduce((acc, entry) => setStepHeader(acc, entry, args.scope), start);
}
function buildStepHeaders(args, assembly) {
  const staticHeaders = args.scope.config.staticHeaders ?? {};
  const seeded = applyStepHeaders(staticHeaders, args);
  if (!isOk(seeded)) return seeded;
  const out = applyCookieHeader(seeded.value, args);
  return attachSignerHeader({ args, assembly, out });
}
var RunStep_headers_default = buildStepHeaders;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.prepare.ts
var LOG7 = getDebug(import.meta.url);
function mergeScopeCarry(scope, addition) {
  const merged = { ...scope.carry, ...addition };
  return { ...scope, carry: merged };
}
function hydrateAndCrypto(input) {
  const { args, primedScope, template } = input;
  const bodyProc = GenericBodyTemplate_default(template.shape, primedScope);
  if (!isOk(bodyProc)) return bodyProc;
  const hydratedBody = bodyProc.value;
  const cryptoArgs = { step: args.step, scope: primedScope, body: hydratedBody };
  const afterCrypto = applyCryptoField(cryptoArgs);
  if (!isOk(afterCrypto)) return afterCrypto;
  return RunStep_seal_default(args.step, afterCrypto.value);
}
function attachBodySig(preBody, pathAndQuery) {
  const sigArgs = { scope: preBody.scope, body: preBody.body, pathAndQuery };
  const signedProc = RunStepBodySigning_signature_default(sigArgs);
  if (!isOk(signedProc)) return signedProc;
  return succeed({ body: signedProc.value, scope: preBody.scope });
}
function prepareStepBody(args, pathAndQuery) {
  const primedScope = RunStepBodySigning_prime_default(args.scope, args.step);
  const step = args.step;
  if (step.method === "GET") return succeed({ body: {}, scope: primedScope });
  const preProc = hydrateAndCrypto({ args, primedScope, template: step.body });
  if (!isOk(preProc)) return preProc;
  const signed = attachBodySig(preProc.value, pathAndQuery);
  if (!isOk(signed)) return signed;
  return sealGuardedBody(step, signed.value);
}
function attachSink(fireBase, maybe) {
  if (maybe === false) return fireBase;
  return { ...fireBase, onSetCookie: maybe };
}
function policyFieldsOf(step) {
  const { redirect, documentMarker, maxTextChars, mediaType } = step;
  const fields = { redirect, documentMarker, maxTextChars, mediaType };
  const kinds = { responseKind: step.response, bodyEncoding: step.encoding };
  const { responseIntegrity } = step;
  return { ...fields, ...kinds, strictUtf8: step.strictUtf8, responseIntegrity };
}
function callPolicyOf(step) {
  const fields = policyFieldsOf(step);
  const named = Object.entries(fields).filter(([, value]) => value !== void 0);
  if (named.length === 0) return {};
  const policy = Object.fromEntries(named);
  return { policy };
}
function baseFire(opts) {
  return {
    body: opts.preparedBody.body,
    query: opts.query,
    extraHeaders: opts.headers,
    ...callPolicyOf(opts.args.step)
  };
}
function assembleFire(opts) {
  const fireBase = baseFire(opts);
  const captured = attachHeaderCapture(fireBase, opts.args.step);
  const onSetCookie = RunStep_cookies_default(opts.args);
  return attachSink(captured, onSetCookie);
}
function buildStepContext(step, bodyValue) {
  const bodyKeyCount = isJsonRecord(bodyValue) ? Object.keys(bodyValue).length : 0;
  return {
    stepName: step.name,
    urlTag: step.urlTag,
    bodyKeyCount,
    extractKeys: Object.keys(step.extractsToCarry)
  };
}
function makeFireArgs(opts, headers) {
  const { args, preparedBody, query } = opts;
  return assembleFire({ args, preparedBody, query, headers });
}
function headersAndFire(args) {
  const { opts, fireScope, baseCtx } = args;
  const bodyJson = JSON.stringify(opts.preparedBody.body);
  const headerInput = { bodyJson, pathAndQuery: opts.pathAndQuery };
  const headersProc = RunStep_headers_default(fireScope, headerInput);
  if (!isOk(headersProc)) return headersProc;
  const fireArgs = makeFireArgs(opts, headersProc.value);
  const { target, preparedBody } = opts;
  return succeed({ fireArgs, fireScope, baseCtx, preparedScope: preparedBody.scope, target });
}
function finalizeDispatch(opts) {
  const fireScope = { ...opts.args, scope: opts.preparedBody.scope };
  const baseCtx = buildStepContext(opts.args.step, opts.preparedBody.body);
  LOG7.debug({ ...baseCtx, message: "[runStep] START" });
  return headersAndFire({ opts, fireScope, baseCtx });
}
function buildDispatchBundle(input) {
  const { args, pathAndQuery, query, target } = input;
  const prepProc = prepareStepBody(args, pathAndQuery);
  if (!isOk(prepProc)) return prepProc;
  const queryMut = { ...query };
  const preparedBody = prepProc.value;
  const opts = { args, preparedBody, pathAndQuery, query: queryMut, target };
  return finalizeDispatch(opts);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Signing/RunStep.clientCert.ts
var UNSUPPORTED = "client certificate unsupported";
var INVALID2 = "client certificate invalid";
function refusal(step, reason) {
  return fail("GENERIC" /* Generic */, `${step.name} ${reason}`);
}
function pairOf(refs, scope) {
  const key = resolveRefText(refs.key, scope);
  const cert = resolveRefText(refs.cert, scope);
  if (key === false || cert === false) return false;
  return { key, cert };
}
function isInstalled(control, refs, scope) {
  const pair = pairOf(refs, scope);
  if (pair === false) return false;
  const installed = control.install(pair);
  return isOk(installed);
}
function installStepCert(args) {
  const refs = args.step.clientCert;
  if (refs === void 0) return succeed(args);
  const control = args.bus.clientCert;
  if (control === void 0) return refusal(args.step, UNSUPPORTED);
  const wasInstalled = isInstalled(control, refs, args.scope);
  if (!wasInstalled) return refusal(args.step, INVALID2);
  return succeed(args);
}
var RunStep_clientCert_default = installStepCert;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.clientCookies.ts
var COOKIE_VALUE = /^[\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]{1,4096}$/;
var NO_CLIENT_COOKIE = none();
function cookieRefOf(source) {
  return typeof source === "string" ? source : source.ref;
}
function checkedCookie(stepName, name, value) {
  if (typeof value === "string" && COOKIE_VALUE.test(value)) return succeed({ name, value });
  return fail("GENERIC" /* Generic */, `${stepName} setCookies ${name} invalid`);
}
function optionalCookie(checked) {
  if (!isOk(checked)) return checked;
  const cookie = some(checked.value);
  return succeed(cookie);
}
function cookieValueOf(stepName, entry, value) {
  if (typeof entry[1] !== "string" && value === "") return succeed(NO_CLIENT_COOKIE);
  const checked = checkedCookie(stepName, entry[0], value);
  return optionalCookie(checked);
}
function clientCookieOf(step, scope, entry) {
  const ref = cookieRefOf(entry[1]);
  if (typeof entry[1] !== "string" && RefPresence_default(ref, scope)) return succeed(NO_CLIENT_COOKIE);
  const resolved = resolveRef(ref, scope);
  return isOk(resolved) ? cookieValueOf(step.name, entry, resolved.value) : resolved;
}
function isFailed(proc) {
  return !isOk(proc);
}
function presentCookie(result) {
  const value = result.value;
  return value.has ? [value.value] : [];
}
function clientCookiesOf(step, scope) {
  const entries = Object.entries(step.setCookies ?? {});
  const resolve2 = clientCookieOf.bind(null, step, scope);
  const resolved = entries.map(resolve2);
  const failed = resolved.find(isFailed);
  if (failed !== void 0) return failed;
  const cookies = resolved.filter(isOk).flatMap(presentCookie);
  return succeed(cookies);
}
function withoutJar(args) {
  const names = Object.keys(args.step.setCookies ?? {});
  if (names.length === 0) return succeed(args);
  return fail("GENERIC" /* Generic */, `${args.step.name} setCookies needs a cookie session`);
}
function withJar(args, jar) {
  const url = stepBaseUrlOf(args);
  if (!isOk(url)) return url;
  const cookie = jar.cookieFor.bind(null, url.value);
  const scope = { ...args.scope, cookie };
  const cookies = clientCookiesOf(args.step, scope);
  if (!isOk(cookies)) return cookies;
  for (const client of cookies.value) jar.set(url.value, client);
  return succeed({ ...args, scope });
}
function bindStepCookies(args) {
  const jar = args.bus.cookies;
  if (jar === void 0) return withoutJar(args);
  return withJar(args, jar);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.session.ts
function prepareStepSession(args) {
  const bound = bindStepCookies(args);
  if (!isOk(bound)) return bound;
  return RunStep_clientCert_default(bound.value);
}
var RunStep_session_default = prepareStepSession;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.url.ts
function scalarToString(v) {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return String(v);
  return false;
}
function buildQueryFromEntries(entries) {
  const bad = entries.find(([, v]) => scalarToString(v) === false);
  if (bad !== void 0) {
    return fail("GENERIC" /* Generic */, `queryTemplate[${bad[0]}] must be a scalar`);
  }
  const pairs = entries.map(([k, v]) => [k, scalarToString(v)]);
  const out = Object.fromEntries(pairs);
  return succeed(out);
}
function coerceQueryRecord(hydrated) {
  if (hydrated === null || typeof hydrated !== "object" || Array.isArray(hydrated)) {
    return fail("GENERIC" /* Generic */, "step.queryTemplate did not hydrate to an object");
  }
  const entries = Object.entries(hydrated);
  return buildQueryFromEntries(entries);
}
function buildQueryRecord(step, scope) {
  if (step.queryTemplate === void 0) return succeed({});
  const hydrated = GenericBodyTemplate_default(step.queryTemplate, scope);
  if (!isOk(hydrated)) return hydrated;
  return coerceQueryRecord(hydrated.value);
}
function parseUrlOrFalse(resolvedUrl) {
  try {
    const parsed = new URL(resolvedUrl);
    return { pathname: parsed.pathname, search: parsed.search };
  } catch {
    return false;
  }
}
function encodeQueryPairs(extra, keys) {
  const pairs = keys.map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(extra[key])}`);
  return pairs.join("&");
}
function buildPathAndQuery(resolvedUrl, extra) {
  const parsed = parseUrlOrFalse(resolvedUrl);
  if (parsed === false) return resolvedUrl;
  const keys = Object.keys(extra);
  if (keys.length === 0) return `${parsed.pathname}${parsed.search}`;
  const joined2 = encodeQueryPairs(extra, keys);
  if (parsed.search.length === 0) return `${parsed.pathname}?${joined2}`;
  return `${parsed.pathname}${parsed.search}&${joined2}`;
}
function resolvePathAndQuery(args) {
  const queryProc = buildQueryRecord(args.step, args.scope);
  if (!isOk(queryProc)) return queryProc;
  const urlProc = stepUrlOf(args);
  if (!isOk(urlProc)) return urlProc;
  const pathAndQuery = buildPathAndQuery(urlProc.value, queryProc.value);
  const target = sendTargetOf(args, urlProc.value);
  return succeed({ pathAndQuery, query: queryProc.value, target });
}
var RunStep_url_default = resolvePathAndQuery;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/RunStep.dispatch.ts
var LOG8 = getDebug(import.meta.url);
function responseKeyCount(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return 0;
  return Object.keys(value).length;
}
function readEnvelopeErrorCode(resp) {
  if (typeof resp !== "object" || resp === null || Array.isArray(resp)) return "";
  const code = resp.error_code;
  if (typeof code === "string") return code;
  if (typeof code === "number") return String(code);
  return "";
}
function describeResponse(resp, isBankTextOmitted) {
  const errorCode = readEnvelopeErrorCode(resp);
  return {
    respKeyCount: responseKeyCount(resp),
    respLength: JSON.stringify(resp).length,
    errorCode: isBankTextOmitted ? redactErrorMessage(errorCode) : errorCode
  };
}
function readCarry(bundle, resp) {
  const step = bundle.fireScope.step;
  const isBankTextOmitted = bundle.fireScope.isBankTextOmitted === true;
  const carryProc = GenericEnvelopeParser_default(resp, step.extractsToCarry, isBankTextOmitted);
  if (!isOk(carryProc)) return carryProc;
  const answerProc = RunStep_answerSlots_default(bundle, resp);
  if (!isOk(answerProc)) return answerProc;
  const optional = extractOptional(resp, step, bundle.preparedScope.carry);
  return succeed({ ...carryProc.value, ...optional, ...answerProc.value });
}
function collectCarry(bundle, resp) {
  const carry = readCarry(bundle, resp);
  if (!isOk(carry)) return carry;
  return RunStep_extractRules_default(bundle, resp, carry.value);
}
function extractAndMerge(bundle, resp) {
  const step = bundle.fireScope.step;
  const classified = RunStep_judge_default(step, resp);
  if (!isOk(classified)) return classified;
  const carry = collectCarry(bundle, resp);
  if (!isOk(carry)) return carry;
  const merged = mergeScopeCarry(bundle.preparedScope, { ...carry.value, ...classified.value });
  return RunStep_derive_default(step, merged);
}
function openAndMerge(bundle, resp) {
  const opened = openGuardedAnswer(bundle, resp);
  if (!isOk(opened)) return opened;
  return extractAndMerge(opened.value.bundle, opened.value.answer);
}
function logFireFail(bundle, errorMessage) {
  const errCtx = { ...bundle.baseCtx, errorMessage: redactErrorMessage(errorMessage) };
  LOG8.debug({ ...errCtx, message: "fireStep FAIL" });
  return true;
}
function logFireOk(bundle, resp) {
  const isBankTextOmitted = bundle.fireScope.isBankTextOmitted === true;
  const descriptor = describeResponse(resp, isBankTextOmitted);
  const okCtx = { ...bundle.baseCtx, ...descriptor };
  LOG8.debug({ ...okCtx, message: "[runStep] fireStep OK" });
  return true;
}
async function fireAndMergeScope(bundle) {
  const respProc = await RunStep_fire_default(bundle.fireScope, bundle.fireArgs, bundle.target);
  if (!isOk(respProc)) {
    logFireFail(bundle, respProc.errorMessage);
    return RunStep_failure_default(bundle.fireScope.step, respProc);
  }
  logFireOk(bundle, respProc.value);
  return openAndMerge(bundle, respProc.value);
}
async function runStep(args) {
  const bound = RunStep_session_default(args);
  if (!isOk(bound)) return bound;
  const resolved = RunStep_url_default(bound.value);
  if (!isOk(resolved)) return resolved;
  const { pathAndQuery, query, target } = resolved.value;
  const bundleProc = buildDispatchBundle({ args: bound.value, pathAndQuery, query, target });
  if (!isOk(bundleProc)) return bundleProc;
  return fireAndMergeScope(bundleProc.value);
}
var RunStep_dispatch_default = runStep;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/SmsOtpFlow.prehookInvoke.ts
function coercePreHookResult(args) {
  if (typeof args.raw !== "string") {
    const msg = `preHook: creds.${args.hook.awaitCredsField}() did not return a string`;
    return fail("GENERIC" /* Generic */, msg);
  }
  return succeed(args.raw);
}
function preHookThrowFail(hook, errorName, invocation) {
  const field = `creds.${hook.awaitCredsField}()`;
  const at = invocation > 1 ? ` on invocation #${String(invocation)} of this login` : "";
  return fail("GENERIC" /* Generic */, `preHook: ${field} threw ${errorName}${at}`);
}
async function invokePreHookFn(args) {
  try {
    const raw = await args.fn();
    return coercePreHookResult({ raw, hook: args.hook });
  } catch (error) {
    const errorName = errorNameOf(error);
    return preHookThrowFail(args.hook, errorName, args.invocation);
  }
}
var SmsOtpFlow_prehookInvoke_default = invokePreHookFn;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/SmsOtpFlow.prehookCache.ts
var DEFAULT_REUSE = "per-flow";
function createPreHookCache() {
  return { pending: /* @__PURE__ */ new Map(), counts: /* @__PURE__ */ new Map() };
}
function reusesAcrossFlow(hook) {
  const mode = hook.reuse ?? DEFAULT_REUSE;
  return mode === "per-flow";
}
function nextInvocation(cache, field) {
  const prior = cache.counts.get(field) ?? 0;
  const next = prior + 1;
  cache.counts.set(field, next);
  return next;
}
async function acquireAndMemoise(args) {
  const field = args.hook.awaitCredsField;
  const invocation = nextInvocation(args.cache, field);
  const pending = SmsOtpFlow_prehookInvoke_default({ fn: args.fn, hook: args.hook, invocation });
  args.cache.pending.set(field, pending);
  const settled = await pending;
  if (!isOk(settled)) args.cache.pending.delete(field);
  return settled;
}
async function acquirePreHookValue(args) {
  if (!reusesAcrossFlow(args.hook)) {
    const invocation = nextInvocation(args.cache, args.hook.awaitCredsField);
    return SmsOtpFlow_prehookInvoke_default({ fn: args.fn, hook: args.hook, invocation });
  }
  const existing = args.cache.pending.get(args.hook.awaitCredsField);
  if (existing === void 0) return acquireAndMemoise(args);
  return existing;
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.carriedUrlRules.ts
function structuredRulesOf(step, slot) {
  const capture = step.structuredCapture;
  return capture?.kind === "sdk-reference" && capture.into === slot ? capture.url : [];
}
function mappedRulesOf(step, slot) {
  const derived = step.deriveCarry ?? [];
  return derived.flatMap((entry) => {
    const op = entry.op;
    if (entry.into !== slot || op?.kind !== "url-path-map" && op?.kind !== "url-compose")
      return [];
    const rules = op.url;
    return Array.isArray(rules) ? op.url : [];
  });
}
function allowedRulesOf(step, slot) {
  const extract = step.extractRules?.[slot]?.url ?? [];
  const final = step.finalUrlInto === slot && typeof step.redirect === "object" ? step.redirect.allow : [];
  const handoff = step.locationCapture?.into === slot ? step.locationCapture.url : [];
  const structured = structuredRulesOf(step, slot);
  const mapped = mappedRulesOf(step, slot);
  return [...extract, ...final, ...handoff, ...structured, ...mapped];
}
function carriedUrlRulesOf(steps, index) {
  const slot = steps[index].urlFromCarry;
  if (slot === void 0) return [];
  return steps.slice(0, index).flatMap((step) => allowedRulesOf(step, slot));
}
var PRIVATE_KEY_BYTES2 = 32;
function paddedPrivateKey(ecdh) {
  const scalar = ecdh.getPrivateKey();
  const padding = Buffer.alloc(PRIVATE_KEY_BYTES2 - scalar.length);
  return Buffer.concat([padding, scalar]);
}
function generateEcdhKey(generator) {
  const ecdh = createECDH(generator.curve);
  const publicKey = ecdh.generateKeys("base64");
  const scalar = paddedPrivateKey(ecdh);
  const privateKey = scalar.toString("base64");
  const slots = { [generator.publicInto]: publicKey, [generator.privateInto]: privateKey };
  const made = succeed(slots);
  return Promise.resolve(made);
}
var EcdhKeypair_default = generateEcdhKey;
var GENERATE_KEY_PAIR = promisify(generateKeyPair);
function spkiSha256Hex(publicKey) {
  const der = publicKey.export({ type: "spki", format: "der" });
  const hash = createHash("sha256").update(der);
  return hash.digest("hex");
}
function keySlot(generator, privateKey) {
  if (generator.keyInto === void 0) return {};
  const pem = privateKey.export({ type: "pkcs8", format: "pem" });
  return { [generator.keyInto]: pem };
}
function hashSlot(generator, publicKey) {
  if (generator.spkiSha256HexInto === void 0) return {};
  const hex = spkiSha256Hex(publicKey);
  return { [generator.spkiSha256HexInto]: hex };
}
async function generateRsaKey(generator) {
  const pair = await GENERATE_KEY_PAIR("rsa", { modulusLength: generator.bits });
  const key = keySlot(generator, pair.privateKey);
  const hash = hashSlot(generator, pair.publicKey);
  return succeed({ ...key, ...hash });
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Crypto/DerEncoding.ts
var DER_TAGS = {
  bitString: 3,
  objectId: 6,
  utf8String: 12,
  printableString: 19,
  ia5String: 22,
  sequence: 48,
  set: 49,
  contextZero: 160
};
var SHORT_FORM_LIMIT = 128;
function lengthOctets(size) {
  const hex = size.toString(16);
  const even = hex.padStart(hex.length + hex.length % 2, "0");
  return Buffer.from(even, "hex");
}
function derLength(size) {
  if (size < SHORT_FORM_LIMIT) return Buffer.of(size);
  const octets = lengthOctets(size);
  const head = Buffer.of(SHORT_FORM_LIMIT + octets.length);
  return Buffer.concat([head, octets]);
}
function derNode(tag, body) {
  const head = Buffer.of(tag);
  const length = derLength(body.length);
  return Buffer.concat([head, length, body]);
}
function derSequence(parts) {
  const body = Buffer.concat(parts);
  return derNode(DER_TAGS.sequence, body);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Crypto/CsrSubject.ts
var SUBJECT_OIDS = {
  O: "55040a",
  OU: "55040b",
  CN: "550403",
  DC: "0992268993f22c640119"
};
var PRINTABLE_TEXT = /^[\d '()+,./:=?a-z-]*$/i;
function directoryText(value) {
  const isPrintable2 = PRINTABLE_TEXT.test(value);
  const tag = isPrintable2 ? DER_TAGS.printableString : DER_TAGS.utf8String;
  const bytes = Buffer.from(value, "utf8");
  return { tag, bytes };
}
function ia5Text(value) {
  const bytes = Buffer.from(value, "utf8");
  if (bytes.length !== value.length) return false;
  return { tag: DER_TAGS.ia5String, bytes };
}
var TEXT_ENCODERS = {
  O: directoryText,
  OU: directoryText,
  CN: directoryText,
  DC: ia5Text
};
function rdnDer(entry) {
  const text = TEXT_ENCODERS[entry.attr](entry.value);
  if (text === false) return false;
  const oidBody = Buffer.from(SUBJECT_OIDS[entry.attr], "hex");
  const oid = derNode(DER_TAGS.objectId, oidBody);
  const value = derNode(text.tag, text.bytes);
  const pair = derSequence([oid, value]);
  return derNode(DER_TAGS.set, pair);
}
function isEncoded(rdn) {
  return rdn !== false;
}
function csrSubjectDer(subject) {
  const rdns = subject.map(rdnDer);
  const encoded = rdns.filter(isEncoded);
  if (encoded.length !== rdns.length) return false;
  return derSequence(encoded);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Crypto/CsrBuilder.ts
var SHA1_WITH_RSA = Buffer.from("300d06092a864886f70d0101050500", "hex");
var VERSION_ZERO = Buffer.from("020100", "hex");
var NO_ATTRIBUTES = Buffer.of(DER_TAGS.contextZero, 0);
var NO_UNUSED_BITS = Buffer.of(0);
function tryPrivateKey(pem) {
  try {
    return createPrivateKey(pem);
  } catch {
    return false;
  }
}
function requestInfo(subject, privateKey) {
  const publicKey = createPublicKey(privateKey);
  const spki = publicKey.export({ type: "spki", format: "der" });
  return derSequence([VERSION_ZERO, subject, spki, NO_ATTRIBUTES]);
}
function signRequest(info, privateKey) {
  const signature = sign("sha1", info, privateKey);
  const bits = Buffer.concat([NO_UNUSED_BITS, signature]);
  const bitString = derNode(DER_TAGS.bitString, bits);
  return derSequence([info, SHA1_WITH_RSA, bitString]);
}
function buildCsr(input) {
  const privateKey = tryPrivateKey(input.keyPem);
  if (privateKey === false || privateKey.asymmetricKeyType !== "rsa") return false;
  const subject = csrSubjectDer(input.subject);
  if (subject === false) return false;
  const info = requestInfo(subject, privateKey);
  const request = signRequest(info, privateKey);
  return request.toString("base64url");
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.generate.csr.ts
var NOT_TEXT = "pkcs10-csr input is not text";
function asText(hydrated) {
  if (!isOk(hydrated)) return hydrated;
  if (typeof hydrated.value !== "string") return fail("GENERIC" /* Generic */, NOT_TEXT);
  return succeed(hydrated.value);
}
function hydrateEntry(entry, scope) {
  const hydrated = GenericBodyTemplate_default(entry.value, scope);
  const text = asText(hydrated);
  if (!isOk(text)) return text;
  return succeed({ attr: entry.attr, value: text.value });
}
function hydrateSubject(subject, scope) {
  const hydrated = subject.map((entry) => hydrateEntry(entry, scope));
  const texts = hydrated.filter(isOk);
  if (texts.length !== hydrated.length) return fail("GENERIC" /* Generic */, NOT_TEXT);
  const values = texts.map((text) => text.value);
  return succeed(values);
}
function keyPemOf(generator, scope) {
  const resolved = resolveRef(generator.keyRef, scope);
  return asText(resolved);
}
function csrInput(generator, scope) {
  const keyPem = keyPemOf(generator, scope);
  if (!isOk(keyPem)) return keyPem;
  const subject = hydrateSubject(generator.subject, scope);
  if (!isOk(subject)) return subject;
  return succeed({ keyPem: keyPem.value, subject: subject.value });
}
function signedSlot(generator, input) {
  const csr = buildCsr(input);
  if (csr === false) return fail("GENERIC" /* Generic */, "pkcs10-csr refused");
  return succeed({ [generator.into]: csr });
}
function generatePkcs10Csr(generator, scope) {
  const input = csrInput(generator, scope);
  const slot = isOk(input) ? signedSlot(generator, input.value) : input;
  return Promise.resolve(slot);
}
var RunStep_generate_csr_default = generatePkcs10Csr;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Steps/RunStep.generate.ts
var GENERATOR_RUNS = {
  "rsa-key": generateRsaKey,
  "pkcs10-csr": RunStep_generate_csr_default,
  "ecdh-key": EcdhKeypair_default
};
function generateFailed(cursor, generator) {
  return fail("GENERIC" /* Generic */, `${cursor.step.name} generate ${generator.kind} failed`);
}
function runOfKind(generator, scope) {
  const kind = generator.kind;
  const run = GENERATOR_RUNS[kind];
  return run(generator, scope);
}
async function runGenerator(cursor, generator) {
  const pending = Promise.resolve().then(() => runOfKind(generator, cursor.scope));
  const made = await pending.catch(() => false);
  if (made === false || !isOk(made)) return generateFailed(cursor, generator);
  const merged = mergeScopeCarry(cursor.scope, made.value);
  return succeed(merged);
}
async function generateFrom(cursor, index) {
  const generators = cursor.step.generate ?? [];
  if (index >= generators.length) return succeed(cursor.scope);
  const next = await runGenerator(cursor, generators[index]);
  if (!isOk(next)) return next;
  return generateFrom({ step: cursor.step, scope: next.value }, index + 1);
}
function generateStepCarry(step, scope) {
  return generateFrom({ step, scope }, 0);
}
var RunStep_generate_default = generateStepCarry;

// src/Scrapers/Pipeline/Strategy/Fetch/FetchConfig.ts
var NETWORK_FETCH_TIMEOUT_MS = 3e4;
var NETWORK_CONNECT_RETRIES = 4;
var NETWORK_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

// src/Scrapers/Pipeline/Types/Brand.ts
function mintSafeUrlForLog(sanitised) {
  return sanitised;
}

// src/Scrapers/Pipeline/Strategy/Fetch/SafeUrlForLog.ts
var UNPARSEABLE_URL = "<unparseable>";
function scrubKnownValues(url, values) {
  if (values === void 0) return url;
  return values.reduce((acc, value) => {
    if (value.length === 0) return acc;
    const redacted = redact(value);
    const hint = String(redacted);
    return acc.split(value).join(hint);
  }, url);
}
function maskedUrl(url, redactUrlValues) {
  const parsed = new URL(url);
  const originPath = `${parsed.origin}${parsed.pathname}`;
  const masked = redactUrlFull(originPath);
  const scrubbed = scrubKnownValues(masked, redactUrlValues);
  return mintSafeUrlForLog(scrubbed);
}
function safeUrlForLog(url, redactUrlValues) {
  try {
    return maskedUrl(url, redactUrlValues);
  } catch {
    return mintSafeUrlForLog(UNPARSEABLE_URL);
  }
}
function rawUrlForms(url, redactUrlValues) {
  const safe = safeUrlForLog(url, redactUrlValues);
  const forms = [{ raw: url, safe }];
  if (URL.canParse(url)) {
    const { href, search } = new URL(url);
    forms.push({ raw: href, safe }, { raw: search, safe: "" });
  }
  return forms.filter((form) => form.raw.length > 0);
}
function scrubUrlFromText(text, url, redactUrlValues) {
  const forms = rawUrlForms(url, redactUrlValues);
  return forms.reduce((acc, form) => acc.split(form.raw).join(form.safe), text);
}

// src/Scrapers/Pipeline/Strategy/Fetch/HttpFailureClassifier.ts
var ERROR_BODY_SNIPPET_LEN = 120;
var OMITTED_BODY_REASON = "response body omitted";
var EDGE_REFUSAL_STATUS = { min: 400, max: 499 };
var HTML_SHAPE = /^\s*</;
var CLOUDFLARE_BLOCK_MARKERS = ["cf-error", "cloudflare"];
var CLOUDFLARE_MITIGATED_HEADER = "cf-mitigated";
var CLOUDFLARE_CHALLENGE_VERDICT = "challenge";
var CLOUDFLARE_BLOCK_REASON = "blocked by Cloudflare edge (WAF) before reaching the API";
var CLOUDFLARE_CHALLENGE_REASON = "challenged by Cloudflare edge (WAF) before reaching the API";
function isCloudflareBlockPage(body) {
  if (!HTML_SHAPE.test(body)) return false;
  const lower = body.toLowerCase();
  return CLOUDFLARE_BLOCK_MARKERS.every((marker) => lower.includes(marker));
}
function isCloudflareBlock(status, body) {
  const isClientError = status >= EDGE_REFUSAL_STATUS.min && status <= EDGE_REFUSAL_STATUS.max;
  return isClientError && isCloudflareBlockPage(body);
}
function matchesCloudflareBlock(failure) {
  return isCloudflareBlock(failure.status, failure.body);
}
function hasCloudflareChallengeHeader(headers) {
  return headers[CLOUDFLARE_MITIGATED_HEADER] === CLOUDFLARE_CHALLENGE_VERDICT;
}
function isCloudflareChallenge(failure) {
  return hasCloudflareChallengeHeader(failure.headers);
}
var EDGE_REFUSAL_RULES = [
  { matches: isCloudflareChallenge, reason: CLOUDFLARE_CHALLENGE_REASON },
  { matches: matchesCloudflareBlock, reason: CLOUDFLARE_BLOCK_REASON }
];
function failureFor(failure, prefix) {
  const refusal2 = EDGE_REFUSAL_RULES.find((rule) => rule.matches(failure));
  if (refusal2) {
    return fail("WAF_BLOCKED" /* WafBlocked */, prefix + refusal2.reason, failure.status);
  }
  const snippet = failure.omitBankText ? OMITTED_BODY_REASON : failure.body.slice(0, ERROR_BODY_SNIPPET_LEN);
  return fail("GENERIC" /* Generic */, prefix + snippet, failure.status);
}
function classifyHttpFailure(failure) {
  const safeUrl2 = safeUrlForLog(failure.url, failure.redactUrlValues);
  const prefix = `${failure.verb} ${safeUrl2} ${String(failure.status)}: `;
  return failureFor(failure, prefix);
}

// src/Scrapers/Pipeline/Strategy/Fetch/ResponseBody.ts
var LOG9 = getDebug(import.meta.url);
function warnCancellation(request) {
  const values = request.redactUrlValues ?? request.reading?.redactUrlValues;
  const url = safeUrlForLog(request.url, values);
  LOG9.warn({ verb: request.verb, url, message: "Response body cancellation failed" });
  return false;
}
async function cancelResponseBody(response, request) {
  try {
    await response.body?.cancel();
    return true;
  } catch {
    return warnCancellation(request);
  }
}
var ResponseBody_default = cancelResponseBody;

// src/Scrapers/Pipeline/Strategy/Fetch/MediaTypeCheck.ts
function mediaTypeOf(response) {
  const contentType = response.headers.get("content-type") ?? "";
  const [mediaType] = contentType.split(";");
  return mediaType.trim().toLowerCase();
}
function isMediaTypeMismatch(response, expected) {
  if (expected === void 0) return false;
  return mediaTypeOf(response) !== expected;
}
async function refuseMediaType(answer) {
  if (!isMediaTypeMismatch(answer.response, answer.reading.mediaType)) return none();
  await ResponseBody_default(answer.response, answer);
  const safeUrl2 = safeUrlForLog(answer.url, answer.reading.redactUrlValues);
  const message = `${answer.verb} ${safeUrl2} ${MEDIA_TYPE_REFUSED_REASON}`;
  const refused2 = fail("GENERIC" /* Generic */, message);
  return some(refused2);
}

// src/Scrapers/Pipeline/Strategy/Fetch/BodyText.ts
var STRICT_UTF82 = new TextDecoder("utf-8", { fatal: true });
function decodeStrict(answer, bytes) {
  try {
    const text = STRICT_UTF82.decode(bytes);
    return succeed(text);
  } catch {
    const safeUrl2 = safeUrlForLog(answer.url, answer.reading.redactUrlValues);
    return fail("GENERIC" /* Generic */, `${answer.verb} ${safeUrl2} ${BODY_NOT_UTF8_REASON}`);
  }
}
async function readResponseBody(answer) {
  if (answer.reading.strictUtf8 !== true) {
    const text = await answer.response.text();
    return succeed(text);
  }
  const bytes = await answer.response.arrayBuffer();
  return decodeStrict(answer, bytes);
}
async function readBodyText(answer) {
  try {
    return await readResponseBody(answer);
  } catch {
    const safeUrl2 = safeUrlForLog(answer.url, answer.reading.redactUrlValues);
    return fail("GENERIC" /* Generic */, `${answer.verb} ${safeUrl2} body read failed`);
  }
}
var BodyText_default = readBodyText;

// src/Scrapers/Pipeline/Strategy/Fetch/StatusPolicy.ts
var RATE_LIMIT_STATUS = 429;
function emptyAnswer() {
  return succeed({});
}
function emptyStatusAnswer(answer) {
  answer.reading.onEmptyResponse?.();
  return emptyAnswer();
}
function refuseStatus(answer) {
  const safeUrl2 = safeUrlForLog(answer.url, answer.reading.redactUrlValues);
  const status = String(answer.response.status);
  return fail("GENERIC" /* Generic */, `${answer.verb} ${safeUrl2} HTTP ${status}`);
}
function refuseRateLimit(answer) {
  const safeUrl2 = safeUrlForLog(answer.url, answer.reading.redactUrlValues);
  const status = String(answer.response.status);
  return fail("WAF_BLOCKED" /* WafBlocked */, `${answer.verb} ${safeUrl2} ${status}: rate limited`);
}
var DECISIONS = {
  empty: emptyStatusAnswer,
  fail: refuseStatus,
  "rate-limit": refuseRateLimit
};
function statusActionFor(answer) {
  if (answer.response.status === RATE_LIMIT_STATUS) return some("rate-limit");
  const action = answer.reading.statusPolicy[answer.response.status];
  if (!action) return none();
  const isDocument = answer.reading.responseKind === "document";
  if (isDocument && action === "empty") return none();
  return some(action);
}
async function applyStatusPolicy(answer) {
  const action = statusActionFor(answer);
  if (!action.has) return none();
  await ResponseBody_default(answer.response, answer);
  const decided = DECISIONS[action.value](answer);
  return some(decided);
}
async function applyRateLimit(answer) {
  await ResponseBody_default(answer.response, answer);
  return refuseRateLimit(answer);
}

// src/Scrapers/Pipeline/Strategy/Fetch/DocumentResponse.ts
async function readDocument(answer) {
  const page = await BodyText_default(answer);
  if (!isOk(page)) return page;
  const marker = answer.reading.documentMarker ?? "";
  if (page.value.includes(marker)) return emptyAnswer();
  const safeUrl2 = safeUrlForLog(answer.url, answer.reading.redactUrlValues);
  return fail("GENERIC" /* Generic */, `${answer.verb} ${safeUrl2} ${DOCUMENT_UNVERIFIED_REASON}`);
}
var DocumentResponse_default = readDocument;

// src/Scrapers/Pipeline/Strategy/Fetch/JsonResponse.ts
function parseJsonText(answer, rawText) {
  try {
    const parsed = JSON.parse(rawText);
    return succeed(parsed);
  } catch (error) {
    const reason = JsonParseFailure_default(error);
    const safeUrl2 = safeUrlForLog(answer.url, answer.reading.redactUrlValues);
    return fail("GENERIC" /* Generic */, `${answer.verb} ${safeUrl2} parse error: ${reason}`);
  }
}
async function parseJsonResponse(answer) {
  const rawText = await BodyText_default(answer);
  if (!isOk(rawText)) return rawText;
  return parseJsonText(answer, rawText.value);
}
var JsonResponse_default = parseJsonResponse;

// src/Scrapers/Pipeline/Strategy/Fetch/RedirectShared.ts
function isRedirectStatus(status) {
  return status >= 300 && status < 400;
}
function answeredUrl(response, requestUrl) {
  if (response.url === "") return requestUrl;
  return response.url;
}
function emitSetCookies(response, responseUrl, hook) {
  const list = response.headers.getSetCookie();
  if (!hook || list.length === 0) return 0;
  hook(list, responseUrl);
  return list.length;
}

// src/Scrapers/Pipeline/Strategy/Fetch/RedirectAccept.ts
var DEFAULT_READING = { statusPolicy: {}, responseKind: "text" };
async function redirectBody(run, response) {
  const reading = run.reading ?? DEFAULT_READING;
  const answer = { response, verb: run.verb, url: run.url, reading };
  return BodyText_default(answer);
}
async function acceptedRedirect(run, value, responseUrl) {
  const body = await redirectBody(run, value);
  if (!isOk(body)) return body;
  const response = new Response(body.value, { status: 200, headers: value.headers });
  return succeed({ response, responseUrl });
}
function isChallenge(response) {
  const headers = Object.fromEntries(response.headers);
  return hasCloudflareChallengeHeader(headers);
}
function hasStatusAction(run, response) {
  const reading = run.reading ?? DEFAULT_READING;
  const answer = { response, verb: run.verb, url: run.url, reading };
  return statusActionFor(answer).has;
}
async function sendAccept(run) {
  const sent = await run.invoke(run.url, { ...run.init, redirect: "manual" }, run);
  if (!isOk(sent)) return sent;
  const { value } = sent;
  const responseUrl = answeredUrl(value, run.url);
  if (!isRedirectStatus(value.status)) return succeed({ response: value, responseUrl });
  if (isChallenge(value)) return succeed({ response: value, responseUrl });
  if (hasStatusAction(run, value)) return succeed({ response: value, responseUrl });
  return acceptedRedirect(run, value, responseUrl);
}
var RedirectAccept_default = sendAccept;

// src/Scrapers/Pipeline/Strategy/Fetch/RedirectHopRules.ts
var FOLLOWED_STATUSES = /* @__PURE__ */ new Set([301, 302, 303, 307, 308]);
var POST_AS_GET_STATUSES = /* @__PURE__ */ new Set([302, 303]);
var NO_STATUSES = /* @__PURE__ */ new Set();
var CROSS_ORIGIN_DROPPED = ["authorization", "proxy-authorization"];
var BODY_HEADERS = [
  "content-encoding",
  "content-language",
  "content-length",
  "content-location",
  "content-type"
];
function postStatusesOf(policy) {
  return policy.postAsGet === true ? POST_AS_GET_STATUSES : NO_STATUSES;
}
function followedAfter(verb, postStatuses) {
  return verb === "GET" ? FOLLOWED_STATUSES : postStatuses;
}
function droppedOnHop(wasPost, hasCrossed) {
  const credentials = hasCrossed ? CROSS_ORIGIN_DROPPED : [];
  const body = wasPost ? BODY_HEADERS : [];
  return [...credentials, ...body];
}
function replaceSessionHeaders(previous, session) {
  const headers = new Headers(previous);
  for (const name of session.owned) headers.delete(name);
  for (const [name, value] of Object.entries(session.values)) headers.set(name, value);
  return headers;
}
function hopHeaders(previous, session, dropped) {
  const headers = replaceSessionHeaders(previous, session);
  for (const name of dropped) headers.delete(name);
  return Object.fromEntries(headers);
}

// src/Scrapers/Pipeline/Strategy/Fetch/RedirectRefusal.ts
function redirectTargetOf(response, baseUrl) {
  const location = response.headers.get("location");
  if (location === null || !URL.canParse(location, baseUrl)) return none();
  return some(new URL(location, baseUrl));
}
function refusalMessage(run, isStatusInMessage, status) {
  const safeUrl2 = safeUrlForLog(run.url, run.redactUrlValues);
  const statusText = isStatusInMessage ? `HTTP ${String(status)} ` : "";
  return `${run.verb} ${safeUrl2} ${statusText}${REDIRECT_REFUSED_REASON}`;
}
function redirectRefusalOf(options) {
  const target = redirectTargetOf(options.response, options.responseUrl);
  const origin = target.has ? target.value.origin : "";
  const path5 = target.has ? target.value.pathname : "";
  return { status: options.status, origin, path: path5 };
}
function refused(run, options) {
  const message = refusalMessage(run, options.isStatusInMessage !== false, options.status);
  const failure = fail("GENERIC" /* Generic */, message);
  return { ...failure, redirectRefusal: redirectRefusalOf(options) };
}
var RedirectRefusal_default = refused;

// src/Scrapers/Pipeline/Strategy/Fetch/RedirectReject.ts
function isChallenge2(response) {
  const headers = Object.fromEntries(response.headers);
  return hasCloudflareChallengeHeader(headers);
}
function challengeInput(run, response, status) {
  const headers = Object.fromEntries(response.headers);
  const redactUrlValues = run.redactUrlValues;
  return { verb: run.verb, url: run.url, status, body: "", headers, redactUrlValues };
}
function challengeFailure(run, response, status) {
  const input = challengeInput(run, response, status);
  return classifyHttpFailure(input);
}
async function refuseRejected(args) {
  const { run, end, status } = args;
  await ResponseBody_default(end.response, run);
  if (isChallenge2(end.response)) return challengeFailure(run, end.response, status);
  emitSetCookies(end.response, end.responseUrl, run.onSetCookie);
  const options = { status, response: end.response, responseUrl: end.responseUrl };
  return RedirectRefusal_default(run, options);
}
async function sendReject(run) {
  const sent = await run.invoke(run.url, { ...run.init, redirect: "manual" }, run);
  if (!isOk(sent)) return sent;
  const { status } = sent.value;
  const responseUrl = answeredUrl(sent.value, run.url);
  if (!isRedirectStatus(status)) return succeed({ response: sent.value, responseUrl });
  return refuseRejected({ run, end: { response: sent.value, responseUrl }, status });
}
var RedirectReject_default = sendReject;

// src/Scrapers/Pipeline/Strategy/Fetch/RedirectFollow.ts
var NO_SESSION2 = { owned: ["cookie"], values: {} };
async function sendFollow(run) {
  const sent = await run.invoke(run.url, run.init, run);
  if (!isOk(sent)) return sent;
  return succeed({ response: sent.value, responseUrl: answeredUrl(sent.value, run.url) });
}
var FIXED_SENDERS = {
  follow: sendFollow,
  reject: RedirectReject_default,
  accept: RedirectAccept_default
};
function hopTarget(response, hop, ctx) {
  const statuses = followedAfter(hop.verb, ctx.postStatuses);
  if (hop.hopsLeft < 1 || !statuses.has(response.status)) return none();
  const location = response.headers.get("location");
  if (location === null || !URL.canParse(location, hop.url)) return none();
  const target = new URL(location, hop.url);
  if (!UrlRule_default(target, ctx.rules)) return none();
  return some(target);
}
function sessionFor2(run, url) {
  if (!run.sessionHeadersFor) return succeed(NO_SESSION2);
  return run.sessionHeadersFor(url);
}
function nextHop(run, hop, target) {
  const url = target.href;
  const session = sessionFor2(run, url);
  if (!isOk(session)) return session;
  const hasCrossedOrigin = hop.hasCrossedOrigin || new URL(hop.url).origin !== target.origin;
  const dropped = droppedOnHop(run.verb === "POST", hasCrossedOrigin);
  const headers = hopHeaders(hop.init.headers, session.value, dropped);
  const init = { method: "GET", headers, redirect: "manual" };
  return succeed({ url, init, verb: "GET", hopsLeft: hop.hopsLeft - 1, hasCrossedOrigin });
}
async function sendHop(ctx, hop) {
  const redaction = { redactUrlValues: ctx.run.redactUrlValues };
  const policy = { verb: hop.verb, mediaType: ctx.run.mediaType, ...redaction };
  const sent = await ctx.run.invoke(hop.url, hop.init, policy);
  if (!isOk(sent)) return sent;
  const response = sent.value;
  const responseUrl = answeredUrl(response, hop.url);
  if (!isRedirectStatus(response.status)) return succeed({ response, responseUrl });
  return continueHop(ctx, hop, { response, responseUrl });
}
async function fileHop(ctx, hop, end) {
  emitSetCookies(end.response, end.responseUrl, ctx.run.onSetCookie);
  const hopContext = { verb: hop.verb, url: hop.url, redactUrlValues: ctx.run.redactUrlValues };
  await ResponseBody_default(end.response, hopContext);
  return hopTarget(end.response, hop, ctx);
}
async function prepareHop(ctx, hop, end) {
  const target = await fileHop(ctx, hop, end);
  if (!target.has) return { kind: "refused" };
  return { kind: "next", procedure: nextHop(ctx.run, hop, target.value) };
}
function refuseManualHop(ctx, end) {
  const options = {
    status: end.response.status,
    response: end.response,
    responseUrl: end.responseUrl,
    isStatusInMessage: false
  };
  return RedirectRefusal_default(ctx.run, options);
}
async function continueHop(ctx, hop, end) {
  const prepared = await prepareHop(ctx, hop, end);
  if (prepared.kind === "refused") return refuseManualHop(ctx, end);
  if (!isOk(prepared.procedure)) return prepared.procedure;
  return sendHop(ctx, prepared.procedure.value);
}
function sendManual(run, policy) {
  const init = { ...run.init, redirect: "manual" };
  const hopsLeft = policy.maxHops;
  const first = { url: run.url, init, verb: run.verb, hopsLeft, hasCrossedOrigin: false };
  const postStatuses = postStatusesOf(policy);
  return sendHop({ run, rules: policy.allow, postStatuses }, first);
}
function sendUnderPolicy(run) {
  const policy = run.policy;
  if (typeof policy === "string") return FIXED_SENDERS[policy](run);
  return sendManual(run, policy);
}

// src/Scrapers/Pipeline/Strategy/Fetch/ResponseHeaderSink.ts
function declaredHeaders(response, names) {
  const reads = names.map((name) => [name, response.headers.get(name)]);
  const found = reads.filter((read) => read[1] !== null);
  return Object.fromEntries(found);
}
function emitResponseHeaders(response, responseUrl, sink) {
  if (sink === void 0) return 0;
  const headers = declaredHeaders(response, sink.names);
  return sink.take(headers, response.status, responseUrl);
}
var ResponseHeaderSink_default = emitResponseHeaders;

// src/Scrapers/Pipeline/Types/Domain/ResponseIntegrityPolicy.ts
var MAX_RESPONSE_BYTES = 8388608;
var SHA256_PATTERN = /^[0-9a-f]{64}$/;
function isResponseIntegrity(value) {
  if (typeof value !== "object" || value === null) return false;
  const maxBytes = Reflect.get(value, "maxBytes");
  const sha256 = Reflect.get(value, "sha256");
  if (typeof maxBytes !== "number" || !Number.isSafeInteger(maxBytes)) return false;
  if (maxBytes < 1 || maxBytes > MAX_RESPONSE_BYTES) return false;
  return sha256 === void 0 || typeof sha256 === "string" && SHA256_PATTERN.test(sha256);
}

// src/Scrapers/Pipeline/Strategy/Fetch/ResponseIntegrityCheck.ts
function failResponseIntegrity(reason) {
  const refusal2 = fail("GENERIC" /* Generic */, reason);
  return { ...refusal2, responseIntegrityRefusal: true };
}
function checkResponseIntegrity(policy, supported) {
  if (policy === void 0) return succeed(void 0);
  if (!isResponseIntegrity(policy)) return failResponseIntegrity(RESPONSE_INTEGRITY_INVALID_REASON);
  if (!supported) return failResponseIntegrity(RESPONSE_INTEGRITY_UNSUPPORTED_REASON);
  return succeed(void 0);
}

// src/Scrapers/Pipeline/Strategy/Fetch/TextResponse.ts
var TEXT_ANSWER_CAP = 65536;
async function readText(answer) {
  const read = await BodyText_default(answer);
  if (!isOk(read)) return read;
  const text = read.value;
  const cap = answer.reading.maxTextChars ?? TEXT_ANSWER_CAP;
  if (text.length <= cap) return succeed({ text });
  const safeUrl2 = safeUrlForLog(answer.url, answer.reading.redactUrlValues);
  return fail("GENERIC" /* Generic */, `${answer.verb} ${safeUrl2} ${TEXT_TOO_LONG_REASON}`);
}
var TextResponse_default = readText;

// src/Scrapers/Pipeline/Strategy/Fetch/NativeFetchDispatch.ts
var LOG10 = getDebug(import.meta.url);
var READERS = {
  json: JsonResponse_default,
  document: DocumentResponse_default,
  text: TextResponse_default
};
var UNREADABLE_BODY_REASON = "response body unreadable";
var FIRE_MESSAGE = "[fetch] FIRE";
var FAIL_MESSAGE = "[fetch] NETWORK FAIL";
var STATUS_MESSAGE = "[fetch] STATUS";
function hasHeaderChallenge(headers) {
  return hasCloudflareChallengeHeader(headers);
}
async function readFailureBody(response) {
  try {
    return await response.text();
  } catch {
    return UNREADABLE_BODY_REASON;
  }
}
async function releaseChallenge(answer) {
  await ResponseBody_default(answer.response, answer);
  return "";
}
function failureText(answer, headers) {
  return hasHeaderChallenge(headers) ? releaseChallenge(answer) : readFailureBody(answer.response);
}
async function classifyStatus(answer) {
  const { response, verb, url } = answer;
  const headers = Object.fromEntries(response.headers);
  const body = await failureText(answer, headers);
  const privacy = { omitBankText: answer.reading.omitBankText };
  const redaction = { redactUrlValues: answer.reading.redactUrlValues };
  const failure = { verb, url, status: response.status, body, headers, ...privacy, ...redaction };
  return classifyHttpFailure(failure);
}
function isChallenge3(response) {
  const headers = Object.fromEntries(response.headers);
  return hasCloudflareChallengeHeader(headers);
}
function isApiSuccess(response) {
  if (!response.ok) return false;
  return !isChallenge3(response);
}
async function decideNonSuccess(answer) {
  if (isChallenge3(answer.response)) return classifyStatus(answer);
  const decided = await applyStatusPolicy(answer);
  if (decided.has) return decided.value;
  return classifyStatus(answer);
}
async function routeResponse(answer) {
  const action = statusActionFor(answer);
  if (action.has && action.value === "rate-limit") return applyRateLimit(answer);
  if (!isApiSuccess(answer.response)) return decideNonSuccess(answer);
  const decided = await applyStatusPolicy(answer);
  if (decided.has) return decided.value;
  const refused2 = await refuseMediaType(answer);
  if (refused2.has) return refused2.value;
  return READERS[answer.reading.responseKind](answer);
}
function emitHooks(run, end) {
  emitSetCookies(end.response, end.responseUrl, run.onSetCookie);
  return ResponseHeaderSink_default(end.response, end.responseUrl, run.reading.headerSink);
}
function logFire(verb, url) {
  LOG10.debug({ verb, url, message: FIRE_MESSAGE });
  return true;
}
function logNetworkFail(run, url, failure) {
  LOG10.debug({ verb: run.verb, url, errorMessage: failure.errorMessage, message: FAIL_MESSAGE });
  return failure;
}
function logStatus(verb, url, status) {
  LOG10.debug({ verb, url, status, message: STATUS_MESSAGE });
  return true;
}
async function dispatchFetch(run) {
  const safeUrl2 = safeUrlForLog(run.url, run.redactUrlValues);
  logFire(run.verb, safeUrl2);
  const sent = await sendUnderPolicy(run);
  if (!isOk(sent)) return logNetworkFail(run, safeUrl2, sent);
  const response = sent.value.response;
  logStatus(run.verb, safeUrl2, response.status);
  emitHooks(run, sent.value);
  return routeResponse({ response, verb: run.verb, url: run.url, reading: run.reading });
}
var LOG11 = getDebug(import.meta.url);
function captureFailurePrefix(state, chunk) {
  if (state.preview === void 0) return false;
  const remaining = state.policy.maxBytes - state.bytes;
  const prefix = chunk.subarray(0, remaining);
  state.preview.text += state.preview.decoder.decode(prefix, { stream: true });
  return true;
}
function overflowRefusal(preview) {
  if (preview && isCloudflareBlock(preview.status, preview.text)) {
    return fail("WAF_BLOCKED" /* WafBlocked */, CLOUDFLARE_BLOCK_REASON);
  }
  return failResponseIntegrity(RESPONSE_BYTE_LIMIT_REASON);
}
function addChunk(state, chunk) {
  captureFailurePrefix(state, chunk);
  state.bytes += chunk.byteLength;
  if (state.bytes > state.policy.maxBytes) return overflowRefusal(state.preview);
  state.hash.update(chunk);
  return succeed(void 0);
}
function finish(state) {
  const digest = state.hash.digest("hex");
  if (state.policy.sha256 !== void 0 && digest !== state.policy.sha256) {
    return failResponseIntegrity(RESPONSE_DIGEST_MISMATCH_REASON);
  }
  return succeed(void 0);
}
function readNext(state) {
  state.reader.read().then((chunk) => acceptChunk(state, chunk)).catch(state.reject);
  return true;
}
function acceptChunk(state, chunk) {
  if (chunk.done) {
    const result = finish(state);
    return state.complete(result);
  }
  const added = addChunk(state, chunk.value);
  if (isOk(added)) return readNext(state);
  state.complete(added);
  return true;
}
function preserveStreamError(error) {
  const normalized = toError(error);
  if (typeof error !== "object" || error === null) return normalized;
  const name = Reflect.get(error, "name");
  if (name === "AbortError" || name === "TimeoutError") normalized.name = name;
  return normalized;
}
function normalizeStreamError(error) {
  try {
    return preserveStreamError(error);
  } catch {
    LOG11.warn({ message: "Response integrity stream error could not be inspected" });
    return new Error("response stream read failed");
  }
}
function completionFor(resolve2) {
  return (result) => {
    resolve2(result);
    return true;
  };
}
function rejectionFor(reject4) {
  return (error) => {
    const normalized = normalizeStreamError(error);
    reject4(normalized);
    return true;
  };
}
function previewFor(response) {
  const decoder = new TextDecoder();
  return { status: response.status, decoder, text: "" };
}
function integrityStateOf(response, reader, policy) {
  const hash = createHash("sha256");
  const preview = response.ok ? void 0 : previewFor(response);
  return { reader, policy, preview, hash, bytes: 0 };
}
function consume(state) {
  return new Promise((resolve2, reject4) => {
    const complete = completionFor(resolve2);
    const failStream = rejectionFor(reject4);
    const loop = { ...state, complete, reject: failStream };
    return readNext(loop);
  });
}

// src/Scrapers/Pipeline/Strategy/Fetch/ResponseIntegrityReader.ts
var LOG12 = getDebug(import.meta.url);
function warnCancellationFailure() {
  LOG12.warn({ message: "Response integrity body cancellation failed" });
  return true;
}
function stop(response, reader, controller) {
  controller.abort();
  reader.cancel().catch(warnCancellationFailure);
  response.body?.cancel().catch(warnCancellationFailure);
  return true;
}
function verifyEmpty(policy) {
  const digest = createHash("sha256").digest("hex");
  if (policy.sha256 !== void 0 && digest !== policy.sha256) {
    return failResponseIntegrity(RESPONSE_DIGEST_MISMATCH_REASON);
  }
  return succeed(void 0);
}
function verifyEmptyResponse(policy, controller) {
  const result = verifyEmpty(policy);
  if (!isOk(result)) controller.abort();
  return result;
}
function finishRead(request, result) {
  if (!isOk(result)) stop(request.response, request.reader, request.controller);
  return result;
}
function failRead(request, error) {
  stop(request.response, request.reader, request.controller);
  throw error;
}
function withCleanup(request, reading) {
  const finished = reading.then((result) => finishRead(request, result));
  const classified = finished.catch((error) => failRead(request, error));
  return classified.finally(() => {
    request.reader.releaseLock();
  });
}
function verifyEmptyRead(policy, controller) {
  const empty = verifyEmptyResponse(policy, controller);
  return Promise.resolve(empty);
}
function verifyRead(request, policy) {
  const state = integrityStateOf(request.response, request.reader, policy);
  const reading = consume(state);
  return withCleanup(request, reading);
}
function verifyResponseIntegrity(response, policy, controller) {
  const reader = response.clone().body?.getReader();
  if (reader === void 0) return verifyEmptyRead(policy, controller);
  const request = { response, reader, controller };
  return verifyRead(request, policy);
}
var ResponseIntegrityReader_default = verifyResponseIntegrity;

// src/Scrapers/Pipeline/Strategy/Fetch/TransportFailure.ts
var ABORT_ERROR_NAMES = /* @__PURE__ */ new Set(["AbortError", "TimeoutError"]);
var SOCKET_ERROR_CODES = /* @__PURE__ */ new Set([
  "EAI_AGAIN",
  "ECONNABORTED",
  "ECONNREFUSED",
  "ECONNRESET",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "ENOTFOUND",
  "EPIPE",
  "ERR_SOCKET_CONNECTION_TIMEOUT",
  "ERR_STREAM_PREMATURE_CLOSE",
  "ETIMEDOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_SOCKET"
]);
var CODE_PATTERN = /^[A-Z][A-Z0-9_]{2,40}$/;
function isAbortRejection(error) {
  if (typeof error !== "object" || error === null) return false;
  try {
    const name = Reflect.get(error, "name");
    return ABORT_ERROR_NAMES.has(name);
  } catch {
    return false;
  }
}
function codeOf(value) {
  if (typeof value !== "object" || value === null) return "";
  try {
    const code = Reflect.get(value, "code");
    return typeof code === "string" && CODE_PATTERN.test(code) ? code : "";
  } catch {
    return "";
  }
}
function errorCodeOf(error) {
  const own = codeOf(error);
  if (own !== "") return own;
  const cause = causeOf(error);
  return codeOf(cause);
}
function causeOf(error) {
  if (typeof error !== "object" || error === null) return false;
  try {
    const cause = Reflect.get(error, "cause");
    return cause;
  } catch {
    return false;
  }
}
function transportErrorType(error) {
  if (isAbortRejection(error)) return "TIMEOUT" /* Timeout */;
  const code = errorCodeOf(error);
  return SOCKET_ERROR_CODES.has(code) ? "NETWORK_ERROR" /* NetworkError */ : "GENERIC" /* Generic */;
}
var TransportFailure_default = transportErrorType;

// src/Scrapers/Pipeline/Strategy/Fetch/CappedBody.ts
function isChallenge4(response) {
  const headers = Object.fromEntries(response.headers);
  return hasCloudflareChallengeHeader(headers);
}
function releasesRedirectBody(response, request) {
  if (request.init.redirect !== "manual" || !isRedirectStatus(response.status)) return false;
  return request.reading.keepRedirectBody !== true;
}
function needsBodyAfterChallenge(response, reading, action) {
  if (action.has) return false;
  if (!isApiSuccess(response)) return true;
  return !isMediaTypeMismatch(response, reading.mediaType);
}
function needsBody(response, request) {
  const { reading } = request;
  if (releasesRedirectBody(response, request)) return false;
  if (isChallenge4(response)) return false;
  const action = statusActionFor({ response, reading });
  if (action.has && action.value === "rate-limit") return false;
  return needsBodyAfterChallenge(response, reading, action);
}
function stopAfterHeaders(response, controller) {
  controller.abort();
  return response;
}
function appliedIntegrity(response, reading, policy) {
  if (isApiSuccess(response)) return policy;
  const isKept2 = reading.keepRedirectBody === true && isRedirectStatus(response.status);
  return isKept2 ? policy : { maxBytes: policy.maxBytes };
}
var UNREADABLE_BODY_REASON2 = "response body unreadable";
function unreadableFailure(response, error) {
  if (isApiSuccess(response) || isRunAborted()) return false;
  if (TransportFailure_default(error) === "TIMEOUT" /* Timeout */) return false;
  return fail("GENERIC" /* Generic */, UNREADABLE_BODY_REASON2, response.status);
}
async function verifyOrRefuse(read) {
  const { response, controller, policy } = read;
  const checked = await ResponseIntegrityReader_default(response, policy, controller);
  return isOk(checked) ? succeed(response) : checked;
}
function handleReadFailure(read, error) {
  const failure = unreadableFailure(read.response, error);
  if (failure === false) throw error;
  return failure;
}
async function checkBoundedBody(read) {
  try {
    return await verifyOrRefuse(read);
  } catch (error) {
    return handleReadFailure(read, error);
  }
}
function effectiveIntegrity(response, reading) {
  const policy = reading.responseIntegrity;
  if (policy === void 0) return { maxBytes: NETWORK_MAX_RESPONSE_BYTES };
  return appliedIntegrity(response, reading, policy);
}
async function readWithinCap(response, controller, reading) {
  const policy = effectiveIntegrity(response, reading);
  return checkBoundedBody({ response, controller, policy });
}
function requestSignal(controller, timeoutMs) {
  const signals = [controller.signal, AbortSignal.timeout(timeoutMs)];
  const runSignal = currentAbortSignal();
  if (runSignal !== false) signals.push(runSignal);
  return AbortSignal.any(signals);
}
async function fetchWithinCap(request) {
  const controller = new AbortController();
  const signal = requestSignal(controller, request.timeoutMs);
  const response = await globalThis.fetch(request.url, { ...request.init, signal });
  if (needsBody(response, request)) return readWithinCap(response, controller, request.reading);
  const stopped = stopAfterHeaders(response, controller);
  return succeed(stopped);
}

// src/Scrapers/Pipeline/Strategy/Fetch/ConnectRetry.ts
var LOG13 = getDebug(import.meta.url);
var CONNECT_TIMEOUT_CODE = "UND_ERR_CONNECT_TIMEOUT";
function isConnectTimeout(error) {
  return errorCauseCodeOf(error) === CONNECT_TIMEOUT_CODE;
}
async function retryOrThrow(failure) {
  if (failure.retries < 1 || isRunAborted() || !isConnectTimeout(failure.error)) {
    throw failure.error;
  }
  LOG13.debug({ retriesLeft: failure.retries, message: "[fetch] CONNECT TIMEOUT retry" });
  return failure.again();
}
async function retryOnConnectTimeout(attempt2, retries) {
  try {
    return await attempt2();
  } catch (error) {
    const again = async () => retryOnConnectTimeout(attempt2, retries - 1);
    return retryOrThrow({ error, retries, again });
  }
}
var ConnectRetry_default = retryOnConnectTimeout;

// src/Scrapers/Pipeline/Strategy/Fetch/NativeFetchNetwork.ts
var INVALID_HEADER_REASON = "invalid request header";
var HEADER_REFUSAL_PATTERN = /invalid header|ByteString/i;
function networkReason(rawReason, request) {
  if (HEADER_REFUSAL_PATTERN.test(rawReason)) return INVALID_HEADER_REASON;
  return scrubUrlFromText(rawReason, request.url, request.redactUrlValues);
}
function toNetworkFailure(error, request) {
  const rawReason = toError(error).message;
  const code = errorCauseCodeOf(error);
  const base = networkReason(rawReason, request);
  const reason = code === "" ? base : `${base} (${code})`;
  const safeUrl2 = safeUrlForLog(request.url, request.redactUrlValues);
  const message = `${request.verb} ${safeUrl2} network error: ${reason}`;
  const errorType = TransportFailure_default(error);
  return fail(errorType, message);
}
async function invokeFetch(request) {
  try {
    const response = await globalThis.fetch(request.url, request.init);
    return succeed(response);
  } catch (error) {
    return toNetworkFailure(error, request);
  }
}
var INVOKE_NATIVE_FETCH = (url, init, policy) => invokeFetch({ url, init, verb: policy.verb, redactUrlValues: policy.redactUrlValues });
function resolveFetchUrl(baseUrl, url) {
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${baseUrl}${url}`;
}
function refuseBody(url, refusal2, redactUrlValues) {
  const safeUrl2 = safeUrlForLog(url, redactUrlValues);
  return fail(refusal2.errorType, `POST ${safeUrl2} ${refusal2.errorMessage}`);
}

// src/Scrapers/Pipeline/Strategy/Fetch/CappedInvoke.ts
function toCappedFailure(args) {
  const { error, url, policy, reading } = args;
  const redactUrlValues = policy.redactUrlValues ?? reading.redactUrlValues;
  const request = { url, verb: policy.verb, redactUrlValues };
  const isTimeout = isRunAborted() || TransportFailure_default(error) === "TIMEOUT" /* Timeout */;
  if (!isTimeout) return toNetworkFailure(error, request);
  const safeUrl2 = safeUrlForLog(url, redactUrlValues);
  return fail("TIMEOUT" /* Timeout */, `${policy.verb} ${safeUrl2} network error: timeout`);
}
function connectRetriesFor(request) {
  if (request.isConnectRetryDisabled) return 0;
  return request.init.redirect === "manual" ? NETWORK_CONNECT_RETRIES : 0;
}
async function attempt(request) {
  return fetchWithinCap(request);
}
async function fetchRetryingConnect(request) {
  const retries = connectRetriesFor(request);
  return ConnectRetry_default(() => attempt(request), retries);
}
async function invokeCapped(request, policy) {
  try {
    return await fetchRetryingConnect(request);
  } catch (error) {
    return toCappedFailure({ error, url: request.url, policy, reading: request.reading });
  }
}
function makeInvokeCapped(timeoutMs, reading, isConnectRetryDisabled) {
  return async (url, init, policy) => invokeCapped({ url, init, timeoutMs, reading, isConnectRetryDisabled }, policy);
}
var CappedInvoke_default = makeInvokeCapped;

// src/Scrapers/Pipeline/Strategy/Fetch/HeaderOverlay.ts
function hasName(names, name) {
  const lower = name.toLowerCase();
  return names.has(lower);
}
function overlayHeaders(base, top) {
  const topKeys = Object.keys(top);
  const topNames = new Set(topKeys.map((name) => name.toLowerCase()));
  const kept = Object.entries(base).filter(([name]) => !hasName(topNames, name));
  const baseKept = Object.fromEntries(kept);
  return { ...baseKept, ...top };
}
var HeaderOverlay_default = overlayHeaders;

// src/Scrapers/Pipeline/Strategy/Fetch/NativeFetchOptions.ts
function seedTransport(options) {
  return {
    timeoutMs: options.timeoutMs,
    capOnlyWithIntegrity: options.capOnlyWithIntegrity === true,
    omitBankText: options.omitBankText !== false,
    responseIntegrity: options.responseIntegrity,
    isConnectRetryDisabled: options.isConnectRetryDisabled === true
  };
}
var JSON_DEFAULT_HEADERS = {
  GET: { "content-type": "application/json" },
  POST: { "content-type": "application/json" }
};
var CAPPED_DEFAULT_HEADERS = {
  GET: {},
  POST: { "content-type": "application/json" }
};

// src/Scrapers/Pipeline/Strategy/Fetch/NativeFetchStrategy.ts
function encodedBody(written) {
  if (written.contentType === false) return new TextEncoder().encode(written.body);
  return written.body;
}
var NativeFetchStrategy = class {
  _baseUrl;
  /**
   * Transport seam — performs the raw request. Defaults to globalThis.fetch;
   * mTLS subclasses replace it in their constructor with a client-cert
   * transport. All downstream response parsing, cookie emission, and logging
   * stay in the shared dispatch pipeline regardless of transport.
   */
  _invoke = INVOKE_NATIVE_FETCH;
  /**
   * Default-headers seam — the headers each verb sends under the caller's.
   * Subclasses replace it in their constructor; the base sends JSON
   * content-type on every verb.
   */
  _verbDefaults = JSON_DEFAULT_HEADERS;
  /**
   * Redirect seam — the policy a call runs under when it names none. The
   * base lets fetch follow redirects; transports built for a bank whose
   * config names a policy replace it in their constructor.
   */
  _redirectDefault = "follow";
  /**
   * Status seam — the statuses this transport's bank decides itself.
   * The base decides none; transports built for a bank whose config names a
   * policy replace it in their constructor.
   */
  _statusPolicy = {};
  /** Drop response snippets from HTTP failures without changing WAF classification. */
  _omitBankText;
  /**
   * Media type seam — the type each response kind's answer must name
   * when the call names none. The base expects none; transports built for a
   * bank whose config names defaults replace it in their constructor.
   */
  _mediaTypes = {};
  /**
   * Strict UTF-8 seam — whether an answer whose call names no choice is
   * decoded as strict UTF-8. The base reads bodies as `text()` does;
   * transports built for a strict bank replace it in their constructor.
   */
  _strictUtf8 = false;
  /** The transport must explicitly opt in only after implementing enforcement. */
  _supportsResponseIntegrity = false;
  _responseIntegrity;
  _isConnectRetryDisabled;
  /** Per-request ceiling; absent keeps the uncapped base transport. */
  _timeoutMs;
  /** Keep the base transport for calls that name no integrity policy. */
  _capOnlyWithIntegrity;
  /**
   * Create a NativeFetchStrategy.
   * @param baseUrl - The base URL for API requests.
   * @param options - Bank defaults; absent policies retain ordinary fetch behavior.
   */
  constructor(baseUrl, options = {}) {
    this._baseUrl = baseUrl;
    const seed = seedTransport(options);
    this._timeoutMs = seed.timeoutMs;
    this._capOnlyWithIntegrity = seed.capOnlyWithIntegrity;
    this._omitBankText = seed.omitBankText;
    this._responseIntegrity = seed.responseIntegrity;
    this._isConnectRetryDisabled = seed.isConnectRetryDisabled;
    this.applySeams(options);
  }
  /**
   * POST a body via the configured transport, written under the call's
   * body encoding (JSON when it names none). A body its writer refuses
   * fails before any request.
   * @param url - Target URL (absolute, or relative to baseUrl).
   * @param data - POST body.
   * @param opts - Fetch options (caller extraHeaders override defaults).
   * @returns Procedure with parsed response or structured failure.
   */
  async fetchPost(url, data, opts) {
    const integrity = this.checkIntegrity(opts);
    if (!isOk(integrity)) return integrity;
    const written = writePostBody(data, opts.bodyEncoding);
    const target = this.resolveUrl(url);
    if (!isOk(written)) return refuseBody(target, written, opts.redactUrlValues);
    const init = this.postInit(opts, written.value);
    const run = this.toRun({ url, init, verb: "POST" }, opts);
    return dispatchFetch(run);
  }
  /**
   * GET via the configured transport.
   * @param url - Target URL (absolute, or relative to baseUrl).
   * @param opts - Fetch options (caller extraHeaders override defaults).
   * @returns Procedure with parsed response or structured failure.
   */
  async fetchGet(url, opts) {
    const integrity = this.checkIntegrity(opts);
    if (!isOk(integrity)) return integrity;
    const headers = HeaderOverlay_default(this._verbDefaults.GET, opts.extraHeaders);
    const init = { method: "GET", headers };
    const run = this.toRun({ url, init, verb: "GET" }, opts);
    return dispatchFetch(run);
  }
  /**
   * Complete a request into a run: resolved URL, this transport's seam, the
   * call's redirect policy (else this transport's default), how its answer
   * is read and its hooks.
   * @param request - The verb method's URL, init and verb.
   * @param opts - The call's fetch options.
   * @returns The run dispatchFetch sends.
   */
  toRun(request, opts) {
    const url = this.resolveUrl(request.url);
    const policy = opts.redirect ?? this._redirectDefault;
    const reading = this.readingOf(opts);
    const invoke = this.invokeFor(reading);
    const hooks = { onSetCookie: opts.onSetCookie, sessionHeadersFor: opts.sessionHeadersFor };
    const redaction = { redactUrlValues: opts.redactUrlValues };
    const invocation = { invoke, mediaType: reading.mediaType, ...redaction };
    return { ...request, ...hooks, ...invocation, url, policy, reading };
  }
  /**
   * How a call's answer is read: this transport's status policy plus the
   * call's response kind (`json` when absent), document marker, text cap,
   * header sink, media type (else this transport's default for the kind) and
   * strict UTF-8 choice (else this transport's).
   * @param opts - The call's fetch options.
   * @returns The reading routeResponse applies.
   */
  readingOf(opts) {
    const responseKind = opts.responseKind ?? "json";
    const { documentMarker, maxTextChars, headerSink, onEmptyResponse } = opts;
    const reading = this.readingDefaults(opts, responseKind);
    const hooks = { responseKind, documentMarker, maxTextChars, headerSink, onEmptyResponse };
    const privacy = { omitBankText: this._omitBankText, redactUrlValues: opts.redactUrlValues };
    const policy = this.readingPolicy(opts);
    const redirect = this.redirectBodyOf(opts);
    return { ...policy, ...hooks, ...reading, ...privacy, ...redirect };
  }
  /**
   * Resolve a URL against the instance baseUrl (absolute URLs pass through).
   * @param url - Caller-supplied URL (absolute or relative).
   * @returns The fully-qualified URL suitable for globalThis.fetch.
   */
  resolveUrl(url) {
    return resolveFetchUrl(this._baseUrl, url);
  }
  /**
   * Whether the call's redirect policy returns a 3xx as its answer, so the
   * capped reader must keep and check that body instead of releasing it.
   * @param opts - The call's fetch options.
   * @returns `keepRedirectBody` set for the `accept` policy.
   */
  redirectBodyOf(opts) {
    const redirect = opts.redirect ?? this._redirectDefault;
    return { keepRedirectBody: redirect === "accept" };
  }
  /**
   * The media type and strict-decoding choice a call's reading applies.
   * @param opts - The call's fetch options.
   * @param responseKind - The call's response kind.
   * @returns This transport's defaults, overridden by the call's choices.
   */
  readingDefaults(opts, responseKind) {
    const mediaType = opts.mediaType ?? this._mediaTypes[responseKind];
    const isStrictUtf8 = opts.strictUtf8 ?? this._strictUtf8;
    return { mediaType, strictUtf8: isStrictUtf8 };
  }
  /**
   * The transport-wide policy and integrity override a call's reading applies.
   * @param opts - The call's fetch options.
   * @returns The status policy and effective integrity policy.
   */
  readingPolicy(opts) {
    const responseIntegrity = opts.responseIntegrity ?? this._responseIntegrity;
    return { statusPolicy: this._statusPolicy, responseIntegrity };
  }
  /**
   * Install the mutable verb, redirect, status, media and decoding seams, plus
   * whether the installed cap lets the transport enforce response integrity.
   * @param options - Bank defaults; absent policies keep this transport's.
   * @returns True once every seam is installed.
   */
  applySeams(options) {
    this._verbDefaults = options.defaultHeaders ?? this._verbDefaults;
    this._redirectDefault = options.redirectPolicy ?? this._redirectDefault;
    this._statusPolicy = options.statusPolicy ?? this._statusPolicy;
    this._mediaTypes = options.mediaTypes ?? this._mediaTypes;
    this._strictUtf8 = options.strictUtf8 ?? this._strictUtf8;
    this._supportsResponseIntegrity = options.timeoutMs !== void 0;
    return true;
  }
  /**
   * Build a POST init from a written body and the call's headers.
   * @param opts - The call's fetch options.
   * @param written - The body its writer produced.
   * @returns Method, headers and the bytes to send.
   */
  postInit(opts, written) {
    const merged = HeaderOverlay_default(this._verbDefaults.POST, opts.extraHeaders);
    const headers = withBodyContentType(merged, written);
    const body = encodedBody(written);
    return { method: "POST", headers, body };
  }
  /**
   * Pick the transport seam for one call: the capped one when the transport
   * has a ceiling and is allowed to apply it here, otherwise the base seam.
   * @param reading - The call's immutable reading policy.
   * @returns The request-local transport.
   */
  invokeFor(reading) {
    const timeoutMs = this._timeoutMs;
    if (timeoutMs === void 0) return this._invoke;
    if (this._capOnlyWithIntegrity && reading.responseIntegrity === void 0) return this._invoke;
    return CappedInvoke_default(timeoutMs, reading, this._isConnectRetryDisabled);
  }
  /**
   * Checks both default and per-call policies before a request is dispatched.
   * @param opts - Call options that may override the default.
   * @returns A policy refusal or permission to continue.
   */
  checkIntegrity(opts) {
    const bank = checkResponseIntegrity(this._responseIntegrity, this._supportsResponseIntegrity);
    if (!isOk(bank)) return bank;
    return checkResponseIntegrity(opts.responseIntegrity, this._supportsResponseIntegrity);
  }
};

// src/Scrapers/Pipeline/Strategy/Fetch/CookieMatch.ts
var SESSION_EXPIRY = 0;
var IPV4_HOST = /^\d{1,3}(?:\.\d{1,3}){3}$/;
function nowEpochS() {
  const nowMs = Date.now();
  return Math.floor(nowMs / 1e3);
}
function isIpHost(host) {
  return IPV4_HOST.test(host) || host.startsWith("[");
}
function domainMatches(host, domain) {
  if (host === domain) return true;
  return host.endsWith(`.${domain}`) && !isIpHost(host);
}
function pathMatches(requestPath, cookiePath) {
  if (requestPath === cookiePath) return true;
  if (!requestPath.startsWith(cookiePath)) return false;
  return cookiePath.endsWith("/") || requestPath.charAt(cookiePath.length) === "/";
}
function defaultPath(requestPath) {
  const lastSlash = requestPath.lastIndexOf("/");
  if (lastSlash <= 0) return "/";
  return requestPath.slice(0, lastSlash);
}
function isExpired(cookie, nowS) {
  return cookie.expiresEpochS !== SESSION_EXPIRY && cookie.expiresEpochS <= nowS;
}
function hostApplies(cookie, host) {
  if (cookie.hostOnly) return host === cookie.domain;
  return domainMatches(host, cookie.domain);
}
function cookieApplies(cookie, target, nowS) {
  if (!hostApplies(cookie, target.host)) return false;
  if (cookie.secure && !target.isSecure) return false;
  if (isExpired(cookie, nowS)) return false;
  return pathMatches(target.path, cookie.path);
}
function targetOf(baseUrl, url) {
  const fullUrl = resolveFetchUrl(baseUrl, url);
  const parsed = URL.parse(fullUrl);
  if (parsed === null) return false;
  const host = parsed.hostname.toLowerCase();
  return { host, path: parsed.pathname, isSecure: parsed.protocol === "https:" };
}

// src/Scrapers/Pipeline/Strategy/Fetch/SetCookieScope.ts
var EXPIRED_EPOCH_S = 1;
function domainAttribute(line) {
  const raw = readAttribute(line, "domain");
  if (raw === false) return false;
  const bare = raw.replace(/^\./, "").toLowerCase();
  if (bare.length === 0) return false;
  return bare;
}
function scopeOf(line, host, allow) {
  const domain = domainAttribute(line);
  if (domain === false) return { domain: host, hostOnly: true };
  if (allow.includes(domain) && domainMatches(host, domain)) return { domain, hostOnly: false };
  if (domain === host) return { domain: host, hostOnly: true };
  return false;
}
function pathOf(line, requestPath) {
  const raw = readAttribute(line, "path");
  if (raw === false || !raw.startsWith("/")) return defaultPath(requestPath);
  return raw;
}
function hasFlag(line, flag) {
  const attributes = line.split(";").slice(1);
  const names = attributes.map((part) => part.split("=")[0].trim().toLowerCase());
  return names.includes(flag);
}
function expiresExpiry(line) {
  const expires = readAttribute(line, "expires");
  if (expires === false) return SESSION_EXPIRY;
  const atMs = Date.parse(expires);
  if (Number.isNaN(atMs)) return SESSION_EXPIRY;
  const atS = Math.floor(atMs / 1e3);
  return Math.max(EXPIRED_EPOCH_S, atS);
}
function expiryOf(line, nowS) {
  const maxAge = readAttribute(line, "max-age");
  if (maxAge === false || !MAX_AGE_RE.test(maxAge)) return expiresExpiry(line);
  const seconds = Number(maxAge);
  if (seconds <= 0) return EXPIRED_EPOCH_S;
  return nowS + seconds;
}
function parseSetCookie(line, context) {
  const pair = parseCookieLine(line);
  if (pair === false) return false;
  const scope = scopeOf(line, context.target.host, context.allow);
  if (scope === false) return false;
  const path5 = pathOf(line, context.target.path);
  const isSecure = hasFlag(line, "secure");
  const expiresEpochS = expiryOf(line, context.nowS);
  return { name: pair.name, value: pair.value, ...scope, path: path5, secure: isSecure, expiresEpochS };
}
var SetCookieScope_default = parseSetCookie;

// src/Scrapers/Pipeline/Strategy/Fetch/DomainCookieJar.ts
var MAX_COOKIES2 = 300;
function isStorable(state, cookie) {
  if (!isSendableCookie(cookie.name, cookie.value)) return false;
  if (!cookie.path.startsWith("/")) return false;
  return cookie.hostOnly || state.allow.includes(cookie.domain);
}
function evictExpiredKey(state, key, nowS) {
  const previous = state.store.get(key);
  if (previous === void 0 || !isExpired(previous, nowS)) return false;
  return state.store.delete(key);
}
function keyOf(cookie) {
  return [cookie.name, cookie.domain, cookie.path].join(";");
}
function purgeExpired(state) {
  const nowS = nowEpochS();
  const expired = [...state.store].filter(([, cookie]) => isExpired(cookie, nowS));
  for (const [key] of expired) state.store.delete(key);
  return expired.length > 0;
}
function evictOldest2(state, key) {
  if (state.store.has(key)) return false;
  purgeExpired(state);
  if (state.store.size < MAX_COOKIES2) return false;
  const oldest = String(state.store.keys().next().value);
  return state.store.delete(oldest);
}
function storeLive(state, key, cookie) {
  evictOldest2(state, key);
  state.store.set(key, { ...cookie });
  return true;
}
function upsert(state, cookie) {
  if (!isStorable(state, cookie)) return state.store.size;
  const key = keyOf(cookie);
  const nowS = nowEpochS();
  evictExpiredKey(state, key, nowS);
  if (isExpired(cookie, nowS)) state.store.delete(key);
  if (!isExpired(cookie, nowS)) storeLive(state, key, cookie);
  return state.store.size;
}
function upsertFromLine(state, isSecure, cookie) {
  const key = keyOf(cookie);
  const stored = state.store.get(key);
  const nowS = nowEpochS();
  const isLiveSecure = stored !== void 0 && stored.secure && !isExpired(stored, nowS);
  if (!isSecure && isLiveSecure) return state.store.size;
  return upsert(state, cookie);
}
function addLines(state, url, lines) {
  const target = targetOf(state.baseUrl, url);
  if (target === false) return state.store.size;
  const context = { target, allow: state.allow, nowS: nowEpochS() };
  const parsed = lines.map((line) => SetCookieScope_default(line, context));
  const cookies = parsed.filter((cookie) => cookie !== false);
  for (const cookie of cookies) upsertFromLine(state, target.isSecure, cookie);
  return state.store.size;
}
function byLongerPath(left, right) {
  return right.path.length - left.path.length;
}
function applicable(state, url) {
  const target = targetOf(state.baseUrl, url);
  if (target === false) return [];
  const nowS = nowEpochS();
  const stored = [...state.store.values()];
  const hits = stored.filter((cookie) => cookieApplies(cookie, target, nowS));
  return hits.sort(byLongerPath);
}
function headerFor(state, url) {
  const cookies = applicable(state, url);
  const pairs = cookies.map((cookie) => `${cookie.name}=${cookie.value}`);
  return pairs.join("; ");
}
function cookieFor(state, url, name) {
  const cookies = applicable(state, url);
  const hit = cookies.find((cookie) => cookie.name === name);
  if (hit === void 0) return none();
  return some(hit.value);
}
function clientToStored(cookie, target) {
  const path5 = cookie.path ?? "/";
  const isSecure = cookie.secure ?? true;
  const scope = { domain: target.host, hostOnly: true, expiresEpochS: SESSION_EXPIRY };
  return { name: cookie.name, value: cookie.value, path: path5, secure: isSecure, ...scope };
}
function setClient(state, url, cookie) {
  const target = targetOf(state.baseUrl, url);
  if (target === false) return state.store.size;
  const stored = clientToStored(cookie, target);
  return upsert(state, stored);
}
function importAll(state, cookies) {
  state.store.clear();
  for (const cookie of cookies) upsert(state, cookie);
  return state.store.size;
}
function exportAll(state) {
  const nowS = nowEpochS();
  const stored = [...state.store.values()];
  const live = stored.filter((cookie) => !isExpired(cookie, nowS));
  return live.map((cookie) => ({ ...cookie }));
}
function clearJar(state) {
  return importAll(state, []);
}
function bindSessionOps(state) {
  return {
    cookieFor: cookieFor.bind(null, state),
    set: setClient.bind(null, state),
    exportAll: exportAll.bind(null, state),
    importAll: importAll.bind(null, state),
    clear: clearJar.bind(null, state)
  };
}
function createDomainCookieJar(baseUrl, allow) {
  const state = { store: /* @__PURE__ */ new Map(), baseUrl, allow };
  const sessionOps = bindSessionOps(state);
  return { add: addLines.bind(null, state), header: headerFor.bind(null, state), ...sessionOps };
}

// src/Scrapers/Pipeline/Mediator/Timing/OtpTimingConfig.ts
var DEFAULT_OTP_TIMEOUT_MS = 18e4;
var OtpTimingConfig_default = DEFAULT_OTP_TIMEOUT_MS;

// src/Scrapers/Pipeline/Mediator/Timing/TimingActions.ts
var RACE_TIMED_OUT = /* @__PURE__ */ Symbol("RACE_TIMED_OUT");
function timeoutSentinel(error) {
  if (error instanceof CallbackTimeoutError) return RACE_TIMED_OUT;
  throw error;
}
async function raceTimeout(ms, promise) {
  try {
    return await CallbackDeadline_default(promise, ms);
  } catch (error) {
    return timeoutSentinel(error);
  }
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/SmsOtpFlow.prehook.ts
var CARRY_PREFIX = "carry.";
var OTP_TIMEOUT_MESSAGE = "OTP timeout \u2014 code not received";
var RUN_ABORT_MESSAGE2 = "scrape aborted";
function missingFnFail(hook) {
  const msg = `preHook: creds.${hook.awaitCredsField} is not a function`;
  return fail("TWO_FACTOR_RETRIEVER_MISSING" /* TwoFactorRetrieverMissing */, msg);
}
function resolvePreHookFn(creds, hook) {
  const fn = creds[hook.awaitCredsField];
  if (typeof fn !== "function") return missingFnFail(hook);
  return succeed(fn);
}
function preHookHint(hook, scope) {
  if (hook.hintFrom === void 0) return "";
  const slot = hook.hintFrom.slice(CARRY_PREFIX.length);
  const hint = scope.carry[slot];
  return typeof hint === "string" ? hint : "";
}
function hintedRetriever(args) {
  const fnProc = resolvePreHookFn(args.creds, args.hook);
  if (!isOk(fnProc)) return fnProc;
  const hint = preHookHint(args.hook, args.scope);
  const fn = fnProc.value.bind(void 0, hint);
  return succeed(fn);
}
function otpBudget(creds) {
  const ms = creds.otpTimeoutMs;
  if (ms === void 0) return succeed(OtpTimingConfig_default);
  if (typeof ms === "number" && Number.isFinite(ms) && ms > 0) return succeed(ms);
  return fail("GENERIC" /* Generic */, "preHook: otpTimeoutMs invalid");
}
async function acquireWithinBudget(args) {
  if (isRunAborted()) return fail("TIMEOUT" /* Timeout */, RUN_ABORT_MESSAGE2);
  const fnProc = hintedRetriever(args);
  if (!isOk(fnProc)) return fnProc;
  const budget = otpBudget(args.creds);
  if (!isOk(budget)) return budget;
  const acquired = acquirePreHookValue({ cache: args.cache, hook: args.hook, fn: fnProc.value });
  return raceAcquisition(budget.value, acquired);
}
async function applyPreHook(args) {
  const valueProc = await acquireWithinBudget(args);
  if (!isOk(valueProc)) return valueProc;
  const nextCarry = { ...args.scope.carry, [args.hook.intoCarryField]: valueProc.value };
  return succeed({ ...args.scope, carry: nextCarry });
}
function racedAcquisition(result) {
  if (result === RACE_TIMED_OUT) return fail("TIMEOUT" /* Timeout */, OTP_TIMEOUT_MESSAGE);
  return result;
}
function failedAcquisition(error) {
  if (toError(error).message !== RUN_ABORT_MESSAGE2) throw error;
  return fail("TIMEOUT" /* Timeout */, RUN_ABORT_MESSAGE2);
}
function raceAcquisition(budgetMs, acquired) {
  const raced = raceTimeout(budgetMs, acquired);
  return raced.then(racedAcquisition, failedAcquisition);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/SmsOtpFlow.prehookGuard.ts
var CARRY_PREFIX2 = "carry.";
var LENGTH_TEXT = /^\d{1,2}$/u;
var DIGITS2 = /^\d+$/u;
var MIN_OTP_LENGTH = 4;
var MAX_OTP_LENGTH = 10;
function previewCookie(jar, url, client) {
  const stored = jar.exportAll();
  const allow = stored.filter((entry) => !entry.hostOnly).map((entry) => entry.domain);
  const preview = createDomainCookieJar(url, allow);
  preview.importAll(stored);
  preview.set(url, client);
  return preview.cookieFor(url, client.name);
}
function pendingCookie(view, name) {
  const stored = view.jar.cookieFor.bind(null, view.url);
  const own = view.args.step.setCookies;
  if (own === void 0 || !Object.hasOwn(own, name)) return stored(name);
  const scope = { ...view.args.scope, cookie: stored };
  const pending = clientCookieOf(view.args.step, scope, [name, own[name]]);
  if (!isOk(pending)) return cookieRefOf(own[name]).startsWith("cookie.") ? pending : none();
  if (!pending.value.has) return stored(name);
  return previewCookie(view.jar, view.url, pending.value.value);
}
function stepCookieView(args, jar, url) {
  const view = { args, jar, url };
  return (name) => pendingCookie(view, name);
}
function guardedStepUrl(args) {
  const { step, scope, reduce } = args;
  const { companyId, carriedUrlRules } = reduce;
  return stepBaseUrlOf({ step, scope, companyId, carriedUrlRules });
}
function stepJarScope(args) {
  const url = guardedStepUrl(args);
  if (!isOk(url)) return url;
  const jar = args.reduce.bus.cookies;
  if (jar === void 0) return succeed(args.scope);
  const cookie = stepCookieView(args, jar, url.value);
  return succeed({ ...args.scope, cookie });
}
function isMiss(proc) {
  return !isOk(proc);
}
function checkPreHookRequires(args) {
  const bound = stepJarScope(args);
  if (!isOk(bound)) return bound;
  const tokens = args.hook.requires ?? [];
  if (tokens.length === 0) return succeed(args.scope);
  const resolved = tokens.map((token) => resolveRef(token, bound.value));
  const miss = resolved.find(isMiss);
  return miss ?? succeed(args.scope);
}
function lengthOf(raw) {
  const text = typeof raw === "number" ? String(raw) : raw;
  if (typeof text !== "string" || !LENGTH_TEXT.test(text)) return false;
  const length = Number(text);
  if (length < MIN_OTP_LENGTH || length > MAX_OTP_LENGTH) return false;
  return length;
}
function statedLength(args) {
  const ref = args.hook.valueLengthRef;
  if (ref === void 0) return succeed(false);
  const slot = ref.slice(CARRY_PREFIX2.length);
  if (!Object.hasOwn(args.scope.carry, slot)) return succeed(false);
  const length = lengthOf(args.scope.carry[slot]);
  if (length !== false) return succeed(length);
  return fail("GENERIC" /* Generic */, `${args.step.name} preHook length invalid`);
}
function checkPreHookReady(args) {
  const ready = checkPreHookRequires(args);
  if (!isOk(ready)) return ready;
  return statedLength(args);
}
function matchesPattern(args, value) {
  if (args.hook.valuePattern === void 0) return true;
  const pattern = new RegExp(args.hook.valuePattern, "u");
  return typeof value === "string" && pattern.test(value);
}
function hasStatedLength(value, length) {
  if (length === false) return true;
  return typeof value === "string" && value.length === length && DIGITS2.test(value);
}
function checkPreHookValue(args, scope, length) {
  const value = scope.carry[args.hook.intoCarryField];
  if (matchesPattern(args, value) && hasStatedLength(value, length)) return succeed(scope);
  return fail("INVALID_OTP" /* InvalidOtp */, `${args.step.name} preHook value invalid`);
}
async function applyGuardedPreHook(args) {
  const ready = checkPreHookReady(args);
  if (!isOk(ready)) return ready;
  const { scope, hook } = args;
  const hookArgs = { scope, creds: args.reduce.creds, hook, cache: args.reduce.preHookCache };
  const hooked = await applyPreHook(hookArgs);
  if (!isOk(hooked)) return hooked;
  return checkPreHookValue(args, hooked.value, ready.value);
}
var SmsOtpFlow_prehookGuard_default = applyGuardedPreHook;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/SmsOtpFlow.runIf.ts
var LOG14 = getDebug(import.meta.url);
function isGuardMet(guard, carry) {
  const value = carry[guard.carry];
  if (typeof value !== "string") return false;
  const text = value.toLowerCase();
  return guard.oneOf.some((allowed) => allowed.toLowerCase() === text);
}
function isStepSkipped(step, scope) {
  const guard = step.runIf;
  if (guard === void 0) return false;
  if (isGuardMet(guard, scope.carry)) return false;
  LOG14.debug({ stepName: step.name, message: "[runIf] step skipped" });
  return true;
}
var SmsOtpFlow_runIf_default = isStepSkipped;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/SmsOtpFlow.reduce.ts
async function resolveStepScope(args, scope, step) {
  const hook = step.preHook;
  if (hook === void 0) return succeed(scope);
  return SmsOtpFlow_prehookGuard_default({ reduce: args, scope, step, hook });
}
async function prepareStepScope(args, scope, step) {
  const generated = await RunStep_generate_default(step, scope);
  if (!isOk(generated)) return generated;
  return resolveStepScope(args, generated.value, step);
}
function stepSession(args) {
  return {
    bus: args.bus,
    carriedUrlRules: args.carriedUrlRules,
    companyId: args.companyId,
    signingKeypair: args.keypair,
    cookieJar: args.cookieJar,
    isBankTextOmitted: args.isBankTextOmitted
  };
}
function makeRunStepArgs(bundle) {
  const session = stepSession(bundle.args);
  return { ...session, step: bundle.step, scope: bundle.scope };
}
async function runOneStep(args, scope, step) {
  const hooked = await prepareStepScope(args, scope, step);
  if (!isOk(hooked)) return hooked;
  const stepArgs = makeRunStepArgs({ args, step, scope: hooked.value });
  return RunStep_dispatch_default(stepArgs);
}
async function runGuardedStep(args, scope, step) {
  if (SmsOtpFlow_runIf_default(step, scope)) return succeed(scope);
  return runOneStep(args, scope, step);
}
async function runAtIndex(args, index, scope) {
  const carriedUrlRules = carriedUrlRulesOf(args.steps, index);
  const nextArgs = { ...args.reduceArgs, carriedUrlRules };
  return runGuardedStep(nextArgs, scope, args.steps[index]);
}
async function reduceStepsAt(args, index, acc) {
  if (!isOk(acc)) return acc;
  if (index >= args.steps.length) return acc;
  const next = await runAtIndex(args, index, acc.value);
  return reduceStepsAt(args, index + 1, next);
}
function reduceSteps(args) {
  const seed = succeed(args.initial);
  return reduceStepsAt(args, args.startIndex, seed);
}
var SmsOtpFlow_reduce_default = reduceSteps;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/SmsOtpFlow.result.ts
function extractTokenFromCarry(scope) {
  const token = scope.carry.token ?? false;
  if (typeof token !== "string" || token.length === 0) {
    return fail("GENERIC" /* Generic */, "sms-otp flow produced no carry.token");
  }
  return succeed(token);
}
function extractBearer(scope, config) {
  const policy = authPolicyOf(config);
  if (!policy.installHeader) return succeed("");
  return extractTokenFromCarry(scope);
}
function extractLongTermTokenFromCarry(config, scope) {
  const carryField = warmCarryField(config);
  if (carryField.length === 0) return "";
  const value = scope.carry[carryField];
  if (typeof value !== "string") return "";
  return value;
}
function makeSeedArgs(args, prep) {
  return {
    config: args.config,
    creds: args.creds,
    keypairs: prep.keypairs,
    fingerprint: prep.fingerprint,
    initialCarry: prep.initialCarry
  };
}
function selectSigningKeypair(config, keypairs) {
  const slot = signerSlotOf(config);
  if (slot === false) return keypairs.ec;
  return keypairs[slot];
}
function freshFlowState() {
  return { cookieJar: createSimpleCookieJar(), preHookCache: createPreHookCache() };
}
function buildReduceArgs(args, prep) {
  return {
    ...freshFlowState(),
    bus: args.bus,
    companyId: args.companyId,
    keypair: selectSigningKeypair(args.config, prep.keypairs),
    creds: args.creds,
    isBankTextOmitted: args.config.omitBankText !== false
  };
}
function makeReduceStepsArgs(bundle) {
  return {
    steps: bundle.args.steps ?? bundle.args.config.steps,
    startIndex: bundle.args.startStepIndex ?? 0,
    reduceArgs: bundle.reduceArgs,
    initial: bundle.initial
  };
}
async function reduceAllSteps(args, prep) {
  const seedArgs = makeSeedArgs(args, prep);
  const initial = seedScope(seedArgs);
  const reduceArgs = buildReduceArgs(args, prep);
  const reduceStepsArgs = makeReduceStepsArgs({ args, reduceArgs, initial });
  return SmsOtpFlow_reduce_default(reduceStepsArgs);
}
function snapshotFlowOutputs(scope, config) {
  const longTermToken = extractLongTermTokenFromCarry(config, scope);
  const carrySnapshot = Object.freeze({ ...scope.carry });
  return { longTermToken, carrySnapshot };
}
function buildFlowResult(scope, config, keypairs) {
  const bearerProc = extractBearer(scope, config);
  if (!isOk(bearerProc)) return bearerProc;
  const outputs = snapshotFlowOutputs(scope, config);
  return succeed({ ...outputs, bearer: bearerProc.value, keypairs });
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/SmsOtpFlow.run.ts
async function runSmsOtpFlow(args) {
  const prepProc = prepareSmsOtpFlow(args);
  if (!isOk(prepProc)) return prepProc;
  const finalProc = await reduceAllSteps(args, prepProc.value);
  if (!isOk(finalProc)) return finalProc;
  return buildFlowResult(finalProc.value, args.config, prepProc.value.keypairs);
}
var SmsOtpFlow_run_default = runSmsOtpFlow;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.budget.ts
var COLD_FLOW_BUDGET = 1;
function isColdStart(args) {
  const startIndex = args.startStepIndex ?? 0;
  return startIndex === 0;
}
function mayStartFlow(args, slot) {
  if (!isColdStart(args)) return true;
  const spent = slot.coldFlowsStarted ?? 0;
  if (spent >= COLD_FLOW_BUDGET) return false;
  slot.coldFlowsStarted = spent + 1;
  return true;
}
function admitFlow(args, slot) {
  const credsProc = RequiredCreds_default(args.config, args.creds);
  if (!isOk(credsProc)) return credsProc;
  const canStart = mayStartFlow(args, slot);
  return succeed(canStart);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/DeviceMemoryStateCodec.ts
var STATE_KIND = "device-memory";
var MAX_ACCOUNT_CHARS2 = 64;
var DEVICE_MEMORY_KEYS = [
  "version",
  "kind",
  "provider",
  "account",
  "deviceId"
];
var DEVICE_ID_PATTERN = /^[\w.:-]{1,256}$/;
function isDeviceMemoryId(value) {
  return typeof value === "string" && DEVICE_ID_PATTERN.test(value);
}
function hasDeviceMemoryKeys(raw) {
  return hasExactKeySet(raw, DEVICE_MEMORY_KEYS);
}
function isDeviceMemoryKind(raw) {
  return raw.kind === STATE_KIND;
}
function isExpectedAccount2(raw, expected) {
  return isBoundedString(raw.account, MAX_ACCOUNT_CHARS2) && raw.account === expected.account;
}
function hasDeviceMemoryId(raw) {
  return isDeviceMemoryId(raw.deviceId);
}
var DEVICE_MEMORY_RULES = [
  { category: "shape", isValid: hasDeviceMemoryKeys },
  { category: "version", isValid: isSupportedVersion },
  { category: "kind", isValid: isDeviceMemoryKind },
  { category: "provider", isValid: isExpectedProvider },
  { category: "account", isValid: isExpectedAccount2 },
  { category: "deviceId", isValid: hasDeviceMemoryId }
];
function decodeDeviceMemoryState(encoded, expected) {
  const raw = decodeStateObject(encoded);
  if (!isOk(raw)) return raw;
  const broken = DEVICE_MEMORY_RULES.find((rule) => !rule.isValid(raw.value, expected));
  if (broken !== void 0) return invalidState(broken.category);
  return succeed(raw.value);
}
function encodeDeviceMemoryState(state, expected) {
  const encoded = encodeStateObject(state, DEVICE_MEMORY_KEYS);
  const roundTrip = decodeDeviceMemoryState(encoded, expected);
  if (!isOk(roundTrip)) return roundTrip;
  return succeed(encoded);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/PersistentAuthStateCodec.ts
function validateFields(raw, expected) {
  const broken = STATE_RULES.find((rule) => !rule.isValid(raw, expected));
  if (broken !== void 0) return invalidState(broken.category);
  return succeed(raw);
}
function decodeStateFields(encoded, expected) {
  const raw = decodeStateObject(encoded);
  if (!isOk(raw)) return raw;
  return validateFields(raw.value, expected);
}
function decodePersistentAuthState(encoded, expected) {
  const state = decodeStateFields(encoded, expected);
  if (!isOk(state)) return state;
  const keyProc = importEcP256Pkcs8(state.value.ecPrivateKeyPkcs8Base64);
  if (!isOk(keyProc)) return invalidState("ecPrivateKey");
  return succeed({ state: state.value, ecKeypair: keyProc.value });
}
function encodePersistentAuthState(state, expected) {
  const encoded = encodeStateObject(state, STATE_KEYS);
  const roundTrip = decodePersistentAuthState(encoded, expected);
  if (!isOk(roundTrip)) return roundTrip;
  return succeed(encoded);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.scrub.ts
var PERSISTED_SECRET_FIELDS = [
  "accessToken",
  "account",
  "clientInstanceId",
  "deviceId",
  "ecPrivateKeyPkcs8Base64"
];
function scrubPersistedValues(failure, state) {
  const errorMessage = PERSISTED_SECRET_FIELDS.reduce(
    (text, field) => text.replaceAll(state[field], REDACTED_HINT),
    failure.errorMessage
  );
  return { ...failure, errorMessage };
}
function omitFlowFailureText(failure) {
  return { ...failure, errorMessage: "persistent auth failed: flow" };
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.persistent.ts
var LOG15 = getDebug(import.meta.url);
var BEARER_CARRY_FIELD = "token";
function durableFail(category) {
  return fail("GENERIC" /* Generic */, `persistent auth failed: ${category}`);
}
function expectationOf2(mode) {
  return { provider: mode.block.provider, account: mode.account };
}
async function invokeOnUpdate(mode, encoded) {
  try {
    const work = mode.onUpdate(encoded);
    await CallbackDeadline_default(work, mode.callbackTimeoutMs);
    return succeed(true);
  } catch {
    return durableFail("callback");
  }
}
async function publishState(mode, state) {
  const expected = expectationOf2(mode);
  const encoded = encodePersistentAuthState(state, expected);
  if (!isOk(encoded)) return encoded;
  return invokeOnUpdate(mode, encoded.value);
}
async function settleDurable(run, settled) {
  const published = await publishState(run.mode, settled.state);
  if (!isOk(published)) return published;
  run.prime.slot.latestCarrySnapshot = settled.carrySnapshot;
  const headerValue = formatAuthValue(run.prime.config, settled.state.accessToken);
  return succeed(headerValue);
}
function baseFlowArgs(prime) {
  const { config, bus, creds, ctx } = prime;
  return { config, bus, creds, companyId: ctx.companyId };
}
function readDeviceIdentity(block, carry) {
  const clientInstanceId = carry[block.clientInstanceIdField];
  const deviceId = carry[block.deviceIdField];
  if (typeof clientInstanceId !== "string") return durableFail("enrollment-identity");
  if (typeof deviceId !== "string") return durableFail("enrollment-identity");
  return succeed({ clientInstanceId, deviceId });
}
function exportEnrolledKey(flow) {
  const ec = flow.keypairs.ec;
  if (ec === void 0) return durableFail("enrollment-key");
  const exported = exportEcP256Pkcs8(ec);
  return isOk(exported) ? exported : durableFail("enrollment-key");
}
function enrolledState(run, flow) {
  const key = exportEnrolledKey(flow);
  if (!isOk(key)) return key;
  const identity = readDeviceIdentity(run.block, flow.carrySnapshot);
  if (!isOk(identity)) return identity;
  const owner = expectationOf2(run.mode);
  const bound = { ...owner, ...identity.value, ecPrivateKeyPkcs8Base64: key.value };
  return succeed({ version: 1, ...bound, accessToken: flow.bearer });
}
async function enrollDurable(run) {
  const flowArgs = baseFlowArgs(run.prime);
  const admitted = admitFlow(flowArgs, run.prime.slot);
  if (!isOk(admitted)) return admitted;
  const flow = admitted.value ? await SmsOtpFlow_run_default(flowArgs) : durableFail("enrollment-budget");
  if (!isOk(flow)) return flow;
  const state = enrolledState(run, flow.value);
  if (!isOk(state)) return state;
  return settleDurable(run, { state: state.value, carrySnapshot: flow.value.carrySnapshot });
}
function isReplayable(run, accessToken) {
  const claims = run.prime.config.jwtClaims ?? { freshnessField: "exp", skewSeconds: 60 };
  return isJwtFresh(accessToken, { ...claims, skewSeconds: run.block.freshnessMarginSeconds });
}
function replayFresh(run, accessToken) {
  run.prime.slot.latestCarrySnapshot = Object.freeze({ [BEARER_CARRY_FIELD]: accessToken });
  const headerValue = formatAuthValue(run.prime.config, accessToken);
  return succeed(headerValue);
}
function resumeFlowArgs(run, rehydrated) {
  const { block } = run;
  const { state, ecKeypair } = rehydrated;
  const base = baseFlowArgs(run.prime);
  const creds = { ...base.creds, [block.clientInstanceIdField]: state.clientInstanceId };
  const initialCarry = { [block.deviceIdField]: state.deviceId };
  return { ...base, creds, initialCarry, keypairs: { ec: ecKeypair }, steps: block.resumeSteps };
}
async function renewExpired(run, rehydrated) {
  const flowArgs = resumeFlowArgs(run, rehydrated);
  const flow = await SmsOtpFlow_run_default(flowArgs);
  if (!isOk(flow)) return scrubPersistedValues(flow, rehydrated.state);
  const state = { ...rehydrated.state, accessToken: flow.value.bearer };
  return settleDurable(run, { state, carrySnapshot: flow.value.carrySnapshot });
}
async function resumeDurable(run, encodedState) {
  const expected = expectationOf2(run.mode);
  const decoded = decodePersistentAuthState(encodedState, expected);
  if (!isOk(decoded)) return decoded;
  const { accessToken } = decoded.value.state;
  if (isReplayable(run, accessToken)) return replayFresh(run, accessToken);
  return renewExpired(run, decoded.value);
}
async function primeBoundDevice(run) {
  const { mode } = run;
  if (mode.kind === "resume") return resumeDurable(run, mode.encodedState);
  return enrollDurable(run);
}
function refuseDurableRefresh(prime) {
  const meta = { companyId: prime.ctx.companyId };
  LOG15.warn(meta, "Persistent auth refuses an in-run renewal \u2014 start a new scrape");
  return durableFail("in-run-renewal");
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.deviceMemory.ts
var LOG16 = getDebug(import.meta.url);
function ownerOf(run) {
  return { provider: run.block.provider, account: run.mode.account.toLowerCase() };
}
function seedOf(run) {
  const { mode } = run;
  if (mode.kind === "enroll") return succeed({});
  const owner = ownerOf(run);
  const stored = decodeDeviceMemoryState(mode.encodedState, owner);
  if (!isOk(stored)) return stored;
  return succeed({ [run.block.deviceIdField]: stored.value.deviceId });
}
function flowArgsOf(run, initialCarry) {
  const { config, bus, creds, ctx } = run.prime;
  return { config, bus, creds, companyId: ctx.companyId, initialCarry };
}
function readDeviceId(run) {
  const deviceId = run.prime.slot.latestCarrySnapshot[run.block.deviceIdField];
  if (!isDeviceMemoryId(deviceId)) return durableFail("device-id");
  return succeed(deviceId);
}
function encodeEnrolled(run, deviceId) {
  const owner = ownerOf(run);
  const state = { version: 1, kind: "device-memory", ...owner, deviceId };
  return encodeDeviceMemoryState(state, owner);
}
async function publishEnrolled(run, deviceId) {
  if (run.mode.kind === "resume") return succeed(false);
  const encoded = encodeEnrolled(run, deviceId);
  if (!isOk(encoded)) return encoded;
  return invokeOnUpdate(run.mode, encoded.value);
}
function logSettled(run, published) {
  if (!isOk(published)) return published;
  LOG16.debug({ mode: run.mode.kind, published: published.value }, "device-memory auth settled");
  return published;
}
async function settleDeviceMemory(run) {
  const deviceId = readDeviceId(run);
  if (!isOk(deviceId)) return deviceId;
  const published = await publishEnrolled(run, deviceId.value);
  return logSettled(run, published);
}
async function primeDeviceMemory(run) {
  const seed = seedOf(run);
  if (!isOk(seed)) return seed;
  const flowArgs = flowArgsOf(run, seed.value);
  const headerValue = await run.runFlow(flowArgs, run.prime.slot);
  if (!isOk(headerValue)) return omitFlowFailureText(headerValue);
  const settled = await settleDeviceMemory(run);
  return isOk(settled) ? headerValue : settled;
}
var TokenStrategyFromConfig_deviceMemory_default = primeDeviceMemory;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.durable.ts
var PERSISTENT_PRIMERS = {
  "bound-device": primeBoundDevice,
  "device-memory": TokenStrategyFromConfig_deviceMemory_default
};
function isPersistentAuthKind(kind) {
  return Object.hasOwn(PERSISTENT_PRIMERS, kind);
}
async function runPrimer(kind, args) {
  const primer = PERSISTENT_PRIMERS[kind];
  return primer(args);
}
async function primeDurable(prime, mode, runFlow) {
  const { block } = mode;
  return runPrimer(block.kind, { prime, mode, block, runFlow });
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.bundle.ts
function accountValues(args, bundle) {
  return bundle.accountFields.map((field) => readCredsString(args.creds, field));
}
function bundleExpectation(args) {
  const identity = bundleIdentity(args, args.bundle);
  const { slots, cookies: hasCookies, maxTokenChars: maxChars } = args.bundle;
  return { ...identity, slots, hasCookies, maxChars };
}
function openStoredBundle(args) {
  const expected = bundleExpectation(args);
  return decodeWarmBundle(args.stored, expected);
}
function seedFromBundle(args, opened) {
  const { carry, cookies } = opened;
  if (cookies === false) return carry;
  const session = args.bus.cookies;
  if (session === void 0) {
    return skipWarmRestore(args.bundle.credsField, WARM_BUNDLE_REJECTIONS.session);
  }
  session.importAll(cookies);
  return carry;
}
function restoreBundle(args) {
  const opened = openStoredBundle(args);
  if (!isOk(opened)) return skipWarmRestore(args.bundle.credsField, opened.errorMessage);
  return seedFromBundle(args, opened.value);
}
function slotTexts(bundle, capture) {
  const snapshot = capture.carrySnapshot;
  const entries = bundle.slots.map((slot) => [
    slot,
    textAt(snapshot, slot)
  ]);
  return Object.fromEntries(entries);
}
function keptCarry(bundle, capture) {
  const carry = slotTexts(bundle, capture);
  const unfilled = bundle.slots.find((slot) => carry[slot] === "");
  if (unfilled === void 0) return succeed(carry);
  return fail("GENERIC" /* Generic */, `slot ${unfilled} is not filled`);
}
function keptJar(args, bundle) {
  if (!bundle.cookies) return false;
  return args.bus.cookies?.exportAll() ?? [];
}
function encodeKept(args, bundle, carry) {
  const identity = bundleIdentity(args, bundle);
  const cookies = keptJar(args, bundle);
  return encodeWarmBundle(identity, { carry, cookies });
}
function bundleIdentity(args, bundle) {
  const accounts = accountValues(args, bundle);
  const tagKey = accountTagKeyOf(args.creds, bundle.accountTagKey ?? "");
  return { provider: bundle.provider, accounts, tagKey };
}
function exportBundle(args, bundle, capture) {
  const carry = keptCarry(bundle, capture);
  if (!isOk(carry)) return publishWithin(bundle, carry);
  const token = encodeKept(args, bundle, carry.value);
  return publishWithin(bundle, token);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/WarmCookieJar.ts
var WARM_JAR_REJECTIONS = {
  size: "token longer than maxTokenChars",
  prefix: "not a v1 cookie-jar token",
  json: "token body is not JSON",
  schema: "token body is not a cookie jar",
  provider: "token belongs to another provider",
  account: "token belongs to another account",
  session: "this run has no cookie session",
  unbound: "no account to bind the token to"
};
function reject3(reason) {
  return fail("GENERIC" /* Generic */, WARM_JAR_REJECTIONS[reason]);
}
function isJarEnvelope(value) {
  if (!isRecordValue(value)) return false;
  const cookies = value.c;
  const isTagged = typeof value.p === "string" && typeof value.a === "string";
  return isTagged && isListValue(cookies) && cookies.every(isStoredCookie);
}
function unwrapBody3(token, maxChars) {
  if (token.length > maxChars) return reject3("size");
  if (!token.startsWith(WARM_TOKEN_PREFIX)) return reject3("prefix");
  const body = token.slice(WARM_TOKEN_PREFIX.length);
  const text = Buffer.from(body, "base64url").toString("utf8");
  return succeed(text);
}
function checkEnvelope3(value, expected) {
  if (!isJarEnvelope(value)) return reject3("schema");
  if (value.p !== expected.provider) return reject3("provider");
  const normalized = expected.account.trim();
  const nonce = typeof value.n === "string" ? value.n : "";
  const key = nonce.length > 0 ? expected.tagKey ?? "" : "";
  if (!identityMatches(value.a, normalized, { key, salt: nonce })) return reject3("account");
  const cookies = value.c.map(projectCookie);
  return succeed(cookies);
}
function isUnbound3(account) {
  return account.trim().length === 0;
}
function encodeWarmJar(identity, cookies) {
  if (isUnbound3(identity.account)) return reject3("unbound");
  const account = identity.account.trim();
  const tag = tagFields(account, identity.tagKey ?? "");
  const envelope = { p: identity.provider, ...tag, c: cookies.map(projectCookie) };
  const json = JSON.stringify(envelope);
  const token = wrapJsonText(json);
  return succeed(token);
}
function decodeWarmJar(token, expected) {
  if (isUnbound3(expected.account)) return reject3("unbound");
  const text = unwrapBody3(token, expected.maxChars);
  if (!isOk(text)) return text;
  const failure = reject3("json");
  const parsed = parseJsonBody(text.value, failure);
  if (!isOk(parsed)) return parsed;
  return checkEnvelope3(parsed.value, expected);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.jar.ts
function jarExpectation(args) {
  const account = readCredsString(args.creds, args.jar.accountField);
  const tagKey = accountTagKeyOf(args.creds, args.jar.accountTagKey ?? "");
  return { provider: args.jar.provider, account, tagKey, maxChars: args.jar.maxTokenChars };
}
function openStoredJar(args) {
  const expected = jarExpectation(args);
  return decodeWarmJar(args.stored, expected);
}
function restoreJar(args) {
  const credsField = args.jar.credsField;
  const session = args.bus.cookies;
  if (session === void 0) return skipWarmRestore(credsField, WARM_JAR_REJECTIONS.session);
  const cookies = openStoredJar(args);
  if (!isOk(cookies)) return skipWarmRestore(credsField, cookies.errorMessage);
  session.importAll(cookies.value);
  return {};
}
function exportJar(args, jar) {
  const cookies = args.bus.cookies?.exportAll() ?? [];
  const account = readCredsString(args.creds, jar.accountField);
  const tagKey = accountTagKeyOf(args.creds, jar.accountTagKey ?? "");
  const token = encodeWarmJar({ provider: jar.provider, account, tagKey }, cookies);
  return publishWithin(jar, token);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.raw.ts
var PRINTABLE_ASCII2 = /^[\x20-\x7E]+$/;
function isBoundRawWarm(warm) {
  return warm.provider !== void 0 && warm.accountFields !== void 0;
}
function rawExpected(args, warm) {
  const accounts = warm.accountFields.map((field) => readCredsString(args.creds, field));
  const tagKey = accountTagKeyOf(args.creds, warm.accountTagKey ?? "");
  return { provider: warm.provider, accounts, tagKey, maxChars: MAX_ACCESS_TOKEN_CHARS };
}
function isRawFresh(args, raw) {
  const warm = args.config.warmStart;
  if (warm?.validation === "bank-call") return true;
  if (args.config.jwtClaims === void 0) return true;
  return isJwtFresh(raw, args.config.jwtClaims);
}
function decodeBoundRaw(args, warm, stored) {
  const expected = rawExpected(args, warm);
  return decodeRawCarry(stored, expected);
}
function restoreRawCarry(args, warm, stored) {
  if (!isBoundRawWarm(warm) || !isRawCarryToken(stored)) return seededRaw(args, warm, stored);
  return restoreBoundRaw(args, warm, stored);
}
function restoreBoundRaw(args, warm, stored) {
  const decoded = decodeBoundRaw(args, warm, stored);
  if (!isOk(decoded)) return skipWarmRestore(warm.credsField, decoded.errorMessage);
  return seededRaw(args, warm, decoded.value);
}
function seededRaw(args, warm, raw) {
  const isShaped = raw.length > 0 && raw.length <= MAX_ACCESS_TOKEN_CHARS && PRINTABLE_ASCII2.test(raw);
  if (!isShaped || !isRawFresh(args, raw)) return false;
  return { [warm.carryField]: raw };
}
function exportRawCarry(args, warm, raw) {
  if (!isBoundRawWarm(warm) || raw.length === 0) return raw;
  const identity = rawExpected(args, warm);
  const encoded = encodeRawCarry(identity, raw);
  const limit = { credsField: warm.credsField, maxTokenChars: MAX_ACCESS_TOKEN_CHARS };
  if (!isOk(encoded)) return publishWithin(limit, encoded);
  if (encoded.value.length <= MAX_ACCESS_TOKEN_CHARS) return encoded.value;
  const fallback = succeed(raw);
  return publishWithin(limit, fallback);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.warm.ts
function clearJar2(args) {
  args.bus.cookies?.clear();
  return true;
}
function clearBundle(args) {
  clearJar2(args);
  args.bus.clientCert?.clear();
  return true;
}
function keepAll() {
  return true;
}
function jarOps(args, jar) {
  return {
    /**
     * Import the stored jar.
     * @param stored - Stored token.
     * @returns An empty carry, or false when skipped.
     */
    restore: (stored) => restoreJar({ ...args, jar, stored }),
    /**
     * Empty the jar.
     * @returns True (ack contract).
     */
    resetCold: () => clearJar2(args),
    /**
     * Encode the jar the login ended with.
     * @returns The jar token, or ''.
     */
    publish: () => exportJar(args, jar)
  };
}
function bundleOps(args, bundle) {
  return {
    /**
     * Import the stored jar, then seed the kept slots.
     * @param stored - Stored token.
     * @returns The kept slots, or false when skipped.
     */
    restore: (stored) => restoreBundle({ ...args, bundle, stored }),
    /**
     * Empty the jar and drop the client cert.
     * @returns True (ack contract).
     */
    resetCold: () => clearBundle(args),
    /**
     * Encode the slots (and jar) the login ended with.
     * @param capture - The flow's outputs.
     * @returns The bundle token, or ''.
     */
    publish: (capture) => exportBundle(args, bundle, capture)
  };
}
function noCarryOps() {
  return {
    /**
     * Seed no carry slot.
     * @returns An empty carry.
     */
    restore: () => ({}),
    resetCold: keepAll,
    /**
     * Publish the flow's own token unchanged.
     * @param capture - The flow's outputs.
     * @returns The flow's long-term token.
     */
    publish: (capture) => capture.longTermToken
  };
}
function carryRestore(args, warm) {
  return (stored) => restoreRawCarry(args, warm, stored);
}
function carryPublish(args, warm) {
  return (capture) => exportRawCarry(args, warm, capture.longTermToken);
}
function carryOps(args, warm) {
  if (warm === false) return noCarryOps();
  return {
    restore: carryRestore(args, warm),
    resetCold: keepAll,
    publish: carryPublish(args, warm)
  };
}
function warmOpsOf(args) {
  const jar = cookieJarWarmOf(args.config);
  if (jar !== false) return jarOps(args, jar);
  const bundle = carryBundleWarmOf(args.config);
  if (bundle !== false) return bundleOps(args, bundle);
  const warm = carryWarmOf(args.config);
  return carryOps(args, warm);
}
function restoreWarmSeed(args) {
  const stored = pickWarmSeed(args.config, args.creds);
  if (stored === false) return false;
  const ops = warmOpsOf(args);
  return ops.restore(stored);
}
function prepareColdStart(args) {
  if (!isColdStart(args)) return true;
  const ops = warmOpsOf(args);
  return ops.resetCold();
}
function exportWarmToken(args, capture) {
  const ops = warmOpsOf(args);
  return ops.publish(capture);
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.flow.ts
var LOG17 = getDebug(import.meta.url);
function toFlowArgs(args) {
  return {
    config: args.config,
    bus: args.bus,
    creds: args.creds,
    companyId: args.companyId,
    initialCarry: args.initialCarry,
    startStepIndex: args.startStepIndex
  };
}
function captureFlowResult(slot, result, shouldReplaceEmpty) {
  if (result.longTermToken.length > 0 || shouldReplaceEmpty) slot.latest = result.longTermToken;
  slot.latestCarrySnapshot = result.carrySnapshot;
  return true;
}
function finishFlow(input) {
  const longTermToken = exportWarmToken(input.args, input.result);
  CookieHandoff_default(input.args, input.slot);
  const shouldReplaceEmpty = isBoundWarmToken(input.args.config);
  captureFlowResult(input.slot, { ...input.result, longTermToken }, shouldReplaceEmpty);
  const headerValue = formatAuthValue(input.args.config, input.result.bearer);
  const isCold = isColdStart(input.args);
  if (isCold) input.slot.latestHeaderValue = headerValue;
  return headerValue;
}
var BUDGET_SPENT_MESSAGE = "this scrape has already spent its one cold login; the session cannot be re-minted in-run \u2014 start a new scrape";
function answerRefusedFlow(args, slot) {
  const minted = slot.latestHeaderValue ?? "";
  const meta = { companyId: args.companyId, hasMintedSession: minted.length > 0 };
  LOG17.warn(meta, "Cold-login budget spent \u2014 refusing a second cold login this run");
  if (minted.length > 0) return succeed(minted);
  return fail("GENERIC" /* Generic */, BUDGET_SPENT_MESSAGE);
}
async function runFlowAndCapture(args, slot) {
  const flowArgs = toFlowArgs(args);
  const flowProc = await SmsOtpFlow_run_default(flowArgs);
  if (!isOk(flowProc)) return flowProc;
  const headerValue = finishFlow({ args, slot, result: flowProc.value });
  return succeed(headerValue);
}
async function runConfiguredFlow(args, slot) {
  const admitted = admitFlow(args, slot);
  if (!isOk(admitted)) return admitted;
  if (!admitted.value) return answerRefusedFlow(args, slot);
  prepareColdStart(args);
  return runFlowAndCapture(args, slot);
}
async function runWarmAttempt(warmSpec, slot) {
  const warmArgs = makeWarmArgs(warmSpec);
  const proc = await runConfiguredFlow(warmArgs, slot);
  if (!isOk(proc)) slot.warmAttemptFailureType = proc.errorType;
  return proc;
}
function warmSeedVerdictOf(args, isAccepted2) {
  const isSupplied = isWarmSeedSupplied(args.config, args.creds);
  return { supplied: isSupplied, accepted: isAccepted2 };
}
function openPrimeCycle(args, isAccepted2) {
  const seed = warmSeedVerdictOf(args, isAccepted2);
  args.slot.usedWarmPath = seed.accepted;
  args.slot.warmSeedRejectedLocally = seed.supplied && !seed.accepted;
  args.slot.warmAttemptFailureType = void 0;
  return true;
}
async function primeInitialImpl(args) {
  const durable = args.slot.persistentAuth;
  if (durable !== void 0) return primeDurable(args, durable, runConfiguredFlow);
  const { config, bus, ctx, creds, slot } = args;
  const flowBase = { config, bus, creds, companyId: ctx.companyId };
  const initialCarry = restoreWarmSeed({ config, bus, creds });
  openPrimeCycle(args, initialCarry !== false);
  if (initialCarry === false) return runConfiguredFlow(flowBase, slot);
  return runWarmAttempt({ ...flowBase, initialCarry }, slot);
}
async function primeFreshImpl(args) {
  const { config, bus, ctx, creds, slot } = args;
  slot.lastMintResumed = false;
  if (slot.persistentAuth !== void 0) return refuseDurableRefresh(args);
  slot.usedWarmPath = false;
  return runConfiguredFlow({ config, bus, creds, companyId: ctx.companyId }, slot);
}
function hasWarmStateImpl(slot) {
  if (slot.persistentAuth !== void 0) return false;
  return slot.usedWarmPath === true;
}

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.recover.ts
function restoreLoginJar(bus, slot) {
  const stash = slot.handoffCookies;
  const jar = bus.cookies;
  if (stash === void 0 || jar === void 0) return 0;
  jar.clear();
  return jar.importAll(stash);
}
async function resumeSession(args) {
  const { config, bus, ctx, creds, slot } = args;
  restoreLoginJar(bus, slot);
  const initialCarry = slot.latestCarrySnapshot;
  const warmSpec = { config, bus, creds, companyId: ctx.companyId, initialCarry };
  const resumeArgs = makeWarmArgs(warmSpec);
  return runConfiguredFlow(resumeArgs, slot);
}
async function resumeCarryBundle(args) {
  const resumed = await resumeSession(args);
  args.slot.lastMintResumed = resumed.success;
  if (isOk(resumed)) return resumed;
  if (isTerminalFailure(resumed) || isRunAborted()) return resumed;
  const canEscalate2 = TokenStrategyFromConfig_fallback_default(args.config, resumed);
  if (!canEscalate2) return resumed;
  return primeFreshImpl(args);
}
var RECOVER_ROUTES = {
  none: primeFreshImpl,
  carry: primeFreshImpl,
  "cookie-jar": primeFreshImpl,
  "carry-bundle": resumeCarryBundle
};
function warmKindOf(config) {
  const warm = config.warmStart;
  if (warm === void 0) return "none";
  return warm.kind ?? "carry";
}
async function primeRecoverImpl(args) {
  if (args.slot.persistentAuth !== void 0) return primeFreshImpl(args);
  const kind = warmKindOf(args.config);
  const route = RECOVER_ROUTES[kind];
  return route(args);
}
var TokenStrategyFromConfig_recover_default = primeRecoverImpl;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/Flow/Lifecycle/TokenStrategyFromConfig.factory.ts
function makePrimeInitial(config, slot) {
  return (bus, ctx, creds) => primeInitialImpl({ config, bus, ctx, creds, slot });
}
function makePrimeFresh(config, slot) {
  return (bus, ctx, creds) => primeFreshImpl({ config, bus, ctx, creds, slot });
}
function makePrimeRecover(config, slot) {
  return (bus, ctx, creds) => TokenStrategyFromConfig_recover_default({ config, bus, ctx, creds, slot });
}
function makeHasWarmState(slot) {
  return () => hasWarmStateImpl(slot);
}
function makeMayEscalate(config) {
  return (failure) => TokenStrategyFromConfig_fallback_default(config, failure);
}
function primeBindings(config, slot) {
  return {
    primeInitial: makePrimeInitial(config, slot),
    primeFresh: makePrimeFresh(config, slot),
    primeRecover: makePrimeRecover(config, slot),
    hasWarmState: makeHasWarmState(slot)
  };
}
function buildTokenGetters(slot) {
  const getLatestLongTermToken = () => slot.latest;
  const getLatestCarrySnapshot = () => slot.latestCarrySnapshot;
  return { getLatestLongTermToken, getLatestCarrySnapshot };
}
function buildWarmGetters(slot) {
  const lastPrimeWasWarm = () => slot.usedWarmPath ?? false;
  const warmSeedRejectedLocally = () => slot.warmSeedRejectedLocally ?? false;
  const warmAttemptFailureType = () => slot.warmAttemptFailureType ?? "";
  const lastRecoveryResumed = () => slot.lastMintResumed ?? false;
  return { lastPrimeWasWarm, warmSeedRejectedLocally, warmAttemptFailureType, lastRecoveryResumed };
}
function buildGetterBindings(slot) {
  const tokenGetters = buildTokenGetters(slot);
  const warmGetters = buildWarmGetters(slot);
  return { ...tokenGetters, ...warmGetters };
}
function buildStrategyBindings(config, slot) {
  const primes = primeBindings(config, slot);
  const getterBindings = buildGetterBindings(slot);
  const mayEscalateWarmFailure = makeMayEscalate(config);
  return { ...primes, ...getterBindings, mayEscalateWarmFailure };
}
function createSlot(args) {
  const slot = { latest: "", latestCarrySnapshot: Object.freeze({}) };
  const mode = args.persistentAuth;
  if (mode === void 0 || mode.kind === "legacy") return slot;
  return { ...slot, persistentAuth: mode };
}
function assembleStrategy(args) {
  const { config } = args;
  const name = args.name ?? STRATEGY_NAME_DEFAULT;
  const slot = createSlot(args);
  const bindings = buildStrategyBindings(config, slot);
  return succeed({ name, ...bindings });
}
function createTokenStrategyFromConfig(args) {
  const gate = gateFlowKind(args.config);
  if (!isOk(gate)) return gate;
  return assembleStrategy(args);
}
var TokenStrategyFromConfig_factory_default = createTokenStrategyFromConfig;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/ApiDirectCallActions.strategy.ts
function createContextStrategy(config, ctx) {
  const modeProc = resolveContextAuthMode(config, ctx);
  if (!isOk(modeProc)) return modeProc;
  return TokenStrategyFromConfig_factory_default({ config, persistentAuth: modeProc.value });
}
var ApiDirectCallActions_strategy_default = createContextStrategy;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/ApiDirectCallActions.action.ts
function resolveBusStrategy(config, ctx) {
  const busProc = ApiMediatorAccessor_default(ctx, PHASE_LABEL);
  if (!isOk(busProc)) return busProc;
  const stratProc = ApiDirectCallActions_strategy_default(config, ctx);
  if (!isOk(stratProc)) return stratProc;
  return succeed({ bus: busProc.value, strategy: stratProc.value });
}
function bootFromNormalised(config, ctx) {
  const proc = resolveBusStrategy(config, ctx);
  if (!isOk(proc)) return proc;
  const creds = mergeOptionsIntoCreds(ctx);
  const fallbackDetail = coldFallbackDetail(config);
  return succeed({ ...proc.value, ctx, creds, fallbackDetail, sessionCarry: config.sessionCarry });
}
function bootApiAction(config, rawCtx) {
  const ctxProc = ApiDirectCallActions_phone_default(rawCtx);
  if (!isOk(ctxProc)) return ctxProc;
  return bootFromNormalised(config, ctxProc.value);
}
function setBusAuth(booted, header) {
  const { bus, strategy, sessionCarry } = booted;
  bus.setRawAuth(header);
  const snapshot = strategy.getLatestCarrySnapshot();
  const session = SessionCarryProjection_default(snapshot, sessionCarry);
  bus.setSessionContext(session);
  return true;
}
function pickFallbackCause(strategy) {
  if (strategy.warmSeedRejectedLocally()) return COLD_FALLBACK_STALE;
  const failureType = strategy.warmAttemptFailureType();
  if (failureType.length === 0) return COLD_FALLBACK_WARM_FAILED;
  const safeType = redactSensitiveEnum(failureType);
  return `${COLD_FALLBACK_WARM_FAILED} (${safeType})`;
}
function didStoredSeedDegrade(strategy) {
  if (strategy.warmSeedRejectedLocally()) return true;
  return strategy.warmAttemptFailureType().length > 0;
}
function warnOnSilentColdFallback(booted, isWarm) {
  if (isWarm) return false;
  if (!didStoredSeedDegrade(booted.strategy)) return false;
  const cause = pickFallbackCause(booted.strategy);
  const detail = `${cause}; ${booted.fallbackDetail}`;
  booted.ctx.logger.warn({ message: `${PHASE_LABEL} ${detail}` });
  return true;
}
function recordWarmState(booted) {
  const isWarm = booted.strategy.lastPrimeWasWarm();
  booted.bus.setSessionWarm(isWarm);
  warnOnSilentColdFallback(booted, isWarm);
  return isWarm;
}
function registerStrategy(booted) {
  const { bus, strategy, ctx, creds, fallbackDetail, sessionCarry } = booted;
  bus.withTokenStrategy(strategy, ctx, creds);
  const hook = ApiDirectCallActions_recovery_default({ bus, ctx, strategy, fallbackDetail, sessionCarry });
  return bus.withRecoveryHook?.(hook) ?? false;
}
function liveDurableAuth(strategy) {
  return {
    /**
     * Resolve the durable token at read time.
     * @returns The freshest long-term token the strategy holds.
     */
    get persistentOtpToken() {
      return strategy.getLatestLongTermToken();
    }
  };
}
function withDurableAuth(ctx, strategy) {
  const token = strategy.getLatestLongTermToken();
  if (token.length === 0) return ctx;
  const liveView = liveDurableAuth(strategy);
  return { ...ctx, durableAuth: some(liveView) };
}
async function completePrimedAuth(booted, header) {
  const { strategy, ctx } = booted;
  recordWarmState(booted);
  setBusAuth(booted, header);
  await ApiDirectCallActions_callback_default(ctx, strategy, header);
  return withDurableAuth(ctx, strategy);
}
async function installPrimedAuth(booted, policy) {
  registerStrategy(booted);
  const primed = await primeAndCheck(booted.bus, policy);
  if (!isOk(primed)) return primed;
  const published = await completePrimedAuth(booted, primed.value);
  return succeed(published);
}
async function runApiDirectCallAction(config, rawCtx) {
  const bootProc = bootApiAction(config, rawCtx);
  if (!isOk(bootProc)) return bootProc;
  const policy = applyAuthPolicy(bootProc.value.bus, config);
  return installPrimedAuth(bootProc.value, policy);
}
var ApiDirectCallActions_action_default = runApiDirectCallAction;

// src/Scrapers/Pipeline/Mediator/ApiDirectCall/ApiDirectCallActions.post.ts
var PROBE_QUERY_LABEL = "POST probe query";
var PROBE_URL_LABEL = "POST probe url";
async function tryProbeQuery(bus, tag) {
  return safeInvoke(PROBE_QUERY_LABEL, () => bus.apiQuery(tag, {}));
}
async function tryProbeUrl(bus, tag) {
  return safeInvoke(PROBE_URL_LABEL, () => bus.apiGet(tag));
}
async function runProbe(probe, bus) {
  const view = probe;
  const { queryTag, urlTag } = view;
  if (queryTag !== void 0) return tryProbeQuery(bus, queryTag);
  if (urlTag !== void 0) return tryProbeUrl(bus, urlTag);
  return fail("GENERIC" /* Generic */, `${PHASE_LABEL} POST probe config missing`);
}
async function executeProbe(probe, ctx) {
  const busProc = ApiMediatorAccessor_default(ctx, PHASE_LABEL);
  if (!isOk(busProc)) return busProc;
  return runProbe(probe, busProc.value);
}
async function runApiDirectCallPost(config, ctx) {
  if (config.probe === void 0) return succeed(ctx);
  const probeProc = await executeProbe(config.probe, ctx);
  if (!isOk(probeProc)) return probeProc;
  return succeed(ctx);
}
var ApiDirectCallActions_post_default = runApiDirectCallPost;

// src/Scrapers/Pipeline/Phases/Base/PhaseTrace.ts
var PHASE_STAGE_EVENT = "phase-stage";
var RESULT_TAG = {
  true: "OK",
  false: "FAIL"
};
function traceTag(r) {
  return RESULT_TAG[String(r.success)];
}
function traceReason(r) {
  if (r.success) return {};
  return { errorType: r.errorType, errorMessage: maskVisibleText(r.errorMessage) };
}

// src/Scrapers/Pipeline/Phases/Base/BasePhase.ts
var BasePhase = class {
  /**
   * Template Method — the ONLY way to execute a phase.
   * Enforces PRE -> ACTION -> POST -> FINAL with Guard Clauses.
   * @param ctx - Pipeline context at phase entry.
   * @returns Final context after all 4 stages, or first failure.
   */
  run(ctx) {
    setActivePhase(this.name);
    return this.runStages(ctx, ctx.logger);
  }
  /**
   * PRE — validation / preparation step. Default: pass through unchanged.
   * @param _ctx - Pipeline context.
   * @param input - Pipeline context to pass through.
   * @returns Succeed with input (no-op default).
   */
  pre(_ctx, input) {
    return this.passThrough(input);
  }
  /**
   * POST — validation after action. Default: pass through unchanged.
   * @param _ctx - Pipeline context.
   * @param input - Pipeline context to pass through.
   * @returns Succeed with input (no-op default).
   */
  post(_ctx, input) {
    return this.passThrough(input);
  }
  /**
   * FINAL — readiness signal. Default: pass through unchanged.
   * @param _ctx - Pipeline context.
   * @param input - Pipeline context to pass through.
   * @returns Succeed with input (no-op default).
   */
  final(_ctx, input) {
    return this.passThrough(input);
  }
  /**
   * Phase-name accessor — subclasses call this from no-this overrides to
   * satisfy `class-methods-use-this`.
   * @returns Phase name.
   */
  phaseName() {
    return this.name;
  }
  /**
   * Pass-through helper used by the PRE/POST/FINAL defaults. Tags the log
   * with the phase name so the inherited override references `this`.
   * @param input - Pipeline context to forward unchanged.
   * @returns Succeed with input wrapped in a resolved promise.
   */
  passThrough(input) {
    input.logger.debug({ message: `[${this.name}] pass-through` });
    const result = succeed(input);
    return Promise.resolve(result);
  }
  /**
   * Validate PRE produced a valid payload for ACTION. Override per phase.
   * @param ctx - Context after PRE completed.
   * @returns True if payload valid for ACTION.
   */
  validatePrePayload(ctx) {
    return Boolean(ctx) && this.name.length > 0;
  }
  /**
   * Drive the 4-stage protocol, stopping at the first failure.
   * @param ctx - Pipeline context at phase entry.
   * @param log - Logger instance.
   * @returns Final context after all 4 stages, or first failure.
   */
  async runStages(ctx, log) {
    const pre = await this.runStage("PRE", log, () => this.pre(ctx, ctx));
    if (!pre.success) return pre;
    if (!this.validatePrePayload(pre.value)) return this.contractViolation();
    return this.runAfterPre(pre.value, log);
  }
  /**
   * Drive ACTION → POST → FINAL, stopping at the first failure.
   * @param input - Context produced by PRE (validated payload).
   * @param log - Logger instance.
   * @returns Final phase context, or first stage failure.
   */
  async runAfterPre(input, log) {
    const action = await this.runStage("ACTION", log, () => this.action(input, input));
    if (!action.success) return action;
    const post = await this.runStage("POST", log, () => this.post(action.value, action.value));
    if (!post.success) return post;
    return this.runStage("FINAL", log, () => this.final(post.value, post.value));
  }
  /**
   * Run one stage: mark it active, execute it, emit its trace event.
   * @param stage - Uppercase stage tag.
   * @param log - Logger instance.
   * @param runner - Stage body.
   * @returns The stage result.
   */
  async runStage(stage, log, runner) {
    setActiveStage(stage);
    const result = await runner();
    this.logStage(log, stage, result);
    return result;
  }
  /**
   * Build contract violation failure for invalid PRE payload.
   * @returns Failure Procedure with contract message.
   */
  contractViolation() {
    const msg = `STAGE_CONTRACT_VIOLATION: ${this.name}.PRE OK but no target payload`;
    return fail("GENERIC" /* Generic */, msg);
  }
  /**
   * Emit the structured `phase-stage` debug event for a completed stage.
   * A FAIL additionally carries its reason via {@link traceReason}.
   * @param log - Logger instance.
   * @param stage - Uppercase stage tag emitted on the wire.
   * @param result - Procedure result whose success bit becomes the tag.
   */
  logStage(log, stage, result) {
    const tag = traceTag(result);
    const base = { event: PHASE_STAGE_EVENT, phase: this.name, stage, result: tag };
    log.debug({ ...base, ...traceReason(result) });
  }
};
var BasePhase_default = BasePhase;

// src/Scrapers/Pipeline/Phases/ApiDirectCall/ApiDirectCallPhase.ts
var ApiDirectCallPhase = class extends BasePhase_default {
  name = "api-direct-call";
  _config;
  /**
   * Create the phase bound to a bank's config literal.
   * @param config - Bank IApiDirectCallConfig literal.
   */
  constructor(config) {
    super();
    this._config = config;
  }
  /** @inheritdoc */
  async pre(_ctx, input) {
    return runApiDirectCallPre(this._config, input);
  }
  /** @inheritdoc */
  async action(_ctx, input) {
    return ApiDirectCallActions_action_default(this._config, input);
  }
  /** @inheritdoc */
  async post(_ctx, input) {
    return ApiDirectCallActions_post_default(this._config, input);
  }
  /** @inheritdoc */
  async final(_ctx, input) {
    input.logger.debug({ phase: this.name, message: "api-direct-call.final" });
    await Promise.resolve();
    return succeed(input);
  }
};
function createApiDirectCallPhase(config) {
  return Reflect.construct(ApiDirectCallPhase, [config]);
}
var ApiDirectCallPhase_default = createApiDirectCallPhase;

// src/Scrapers/Pipeline/Mediator/Scrape/MirrorDetection.ts
var LOG18 = getDebug("scrape-phase");
function compareLocale2(a, b) {
  const result = a.localeCompare(b);
  if (result < 0) return -1;
  if (result > 0) return 1;
  return 0;
}
function canonicalizeTxn(txn) {
  const amount = txn.originalAmount ?? txn.chargedAmount ?? 0;
  return `${txn.date}|${String(amount)}|${txn.description ?? ""}`;
}
function computeFingerprint(account) {
  const canonicals = account.txns.map(canonicalizeTxn);
  const sorted = [...canonicals].sort(compareLocale2);
  return sorted.join("\n");
}
function decideMirrorByFingerprints(fingerprints) {
  const uniqueCount = new Set(fingerprints).size;
  const totalCount = fingerprints.length;
  if (uniqueCount === totalCount) return { isMirrored: false, message: "all-unique" };
  const dupCount = String(totalCount - uniqueCount + 1);
  const msg = `MIRROR_SUSPECT: ${dupCount} of ${String(totalCount)} accounts share fingerprint`;
  LOG18.warn({ message: msg });
  return { isMirrored: true, message: msg };
}
function detectMirroredAccounts(accounts) {
  if (accounts.length < 2) return { isMirrored: false, message: "single-account" };
  const fingerprints = accounts.map(computeFingerprint).filter((fp) => fp.length > 0);
  if (fingerprints.length < 2) return { isMirrored: false, message: "all-unique" };
  return decideMirrorByFingerprints(fingerprints);
}
var MirrorDetection_default = detectMirroredAccounts;

// src/Scrapers/Pipeline/Mediator/Scrape/WindowCompletenessAudit.ts
var LOG19 = getDebug(import.meta.url);
function logWindowCompleteness(scrape) {
  const isExhausted = scrape.backfillExhausted === true;
  if (!isExhausted) {
    LOG19.debug({ stage: "POST", message: "[AUDIT] | WINDOW | NOT_EXHAUSTED |" });
    return "NOT_EXHAUSTED";
  }
  const reason = "EXHAUSTED - backfill spent, rows may stop short of the requested start";
  LOG19.warn({ stage: "POST", message: `[AUDIT] | WINDOW | ${reason} |` });
  return "EXHAUSTED";
}
var WindowCompletenessAudit_default = logWindowCompleteness;

// src/Scrapers/Pipeline/Mediator/Scrape/ForensicAuditAction.ts
var LOG20 = getDebug("scrape-phase");
function showLastDigits(acctNum) {
  return redact(acctNum);
}
function redactDesc(desc) {
  if (!desc) return "<merchant:0>";
  return redact5(desc);
}
function resolveTxnDateLabel(raw) {
  if (!raw) return "";
  return bankMomentOfInstant(raw).format("D.M.YYYY");
}
function formatTxnLine(txn) {
  const date = resolveTxnDateLabel(txn.date);
  const rawAmt = txn.chargedAmount ?? txn.originalAmount ?? 0;
  const amt = redact2(rawAmt);
  const cur = txn.originalCurrency ?? "ILS";
  const desc = redactDesc(txn.description ?? "");
  return `  ${date.padEnd(12)} ${amt.padStart(10)} ${cur.padEnd(4)} ${desc}`;
}
function logTxnPreview(acct) {
  const lines = acct.txns.map(formatTxnLine);
  const body = lines.join("\n");
  const cardLabel = showLastDigits(acct.accountNumber);
  LOG20.debug({
    stage: "POST",
    message: `${cardLabel} txns:
${body}`
  });
  return true;
}
function logAccountTxnSummary(acct) {
  const acctLabel = showLastDigits(acct.accountNumber);
  const count = String(acct.txns.length);
  LOG20.info({
    stage: "POST",
    message: `--- Account ${acctLabel} | ${count} txns ---`
  });
  if (acct.txns.length > 0) logTxnPreview(acct);
  return true;
}
function logMirrorCheck(accounts) {
  const mirrorResult = MirrorDetection_default(accounts);
  LOG20.debug({ stage: "POST", message: `[AUDIT] | MIRROR CHECK | ${mirrorResult.message} |` });
  return true;
}
function logForensicAudit(input) {
  let accounts = [];
  if (input.scrape.has) accounts = input.scrape.value.accounts;
  logMirrorCheck(accounts);
  if (input.scrape.has) WindowCompletenessAudit_default(input.scrape.value);
  accounts.map(logAccountTxnSummary);
  return true;
}
var ForensicAuditAction_default = logForensicAudit;

// src/Scrapers/Pipeline/Mediator/Scrape/CoverageAudit/EvidenceLedger.ts
var CAVEAT_ORDER = Object.freeze([
  "paginationStoppedEarly",
  "declaredRowShortfall",
  "declaredRowAuditUnavailable",
  "extractionShortfall",
  "extractionAuditUnavailable",
  "mappingRejectedRows",
  "walkOrderViolated"
]);
function noterFor(seen) {
  return (caveat) => {
    const isFirst = !seen.has(caveat);
    seen.add(caveat);
    return isFirst;
  };
}
function conditionalNoterFor(seen, note) {
  return (caveat, condition) => {
    if (condition) note(caveat);
    return seen.has(caveat);
  };
}
function readerFor(seen) {
  return () => CAVEAT_ORDER.filter((c) => seen.has(c));
}
function makeEvidenceLedger() {
  const seen = /* @__PURE__ */ new Set();
  const note = noterFor(seen);
  const noteWhen = conditionalNoterFor(seen, note);
  const caveats = readerFor(seen);
  return { note, noteWhen, caveats };
}

// src/Scrapers/Pipeline/Mediator/Scrape/CoverageAudit/MapRejects.ts
var LOG21 = getDebug(import.meta.url);
function rejectMessage(label, result) {
  const detail = `extracted=${String(result.extracted)} mapped=${String(result.mapped)}`;
  if (result.rejected === 0) return `mapping ${label}: complete (${detail})`;
  return `mapping ${label}: UNREADABLE \u2014 rejected=${String(result.rejected)} (${detail})`;
}
function reportMapRejects(args) {
  const rejected = args.extracted - args.mapped;
  const result = { extracted: args.extracted, mapped: args.mapped, rejected };
  const message = rejectMessage(args.label, result);
  const hasRejects = rejected > 0;
  if (hasRejects) LOG21.warn({ message });
  else LOG21.debug({ message });
  return result;
}
var MapRejects_default = reportMapRejects;

// src/Scrapers/Pipeline/Mediator/Scrape/CoverageAudit/WindowCoverageVerdict.ts
function gapFields(coverage) {
  if (coverage.oldest === "") return {};
  if (!coverage.requestedStartReadable) return { oldest: coverage.oldest };
  return { oldest: coverage.oldest, gapDays: coverage.gapDays };
}
function unproven(args, reason) {
  const requestedStart = args.requestedStart;
  return { status: "unproven", reason, requestedStart, ...gapFields(args.coverage) };
}
function reached(args) {
  const head = { requestedStart: args.requestedStart, oldest: args.coverage.oldest };
  if (args.caveats.length === 0) return { status: "covered", ...head };
  return { status: "lowerBoundReached", ...head, caveats: args.caveats };
}
function classifyWindowCoverage(args) {
  if (!args.coverage.requestedStartReadable) return unproven(args, "requestedStartUnreadable");
  if (args.stop !== "covered") return unproven(args, args.stop);
  return reached(args);
}

// src/Scrapers/Pipeline/Mediator/Scrape/StartWindow.ts
var LOG22 = getDebug(import.meta.url);
function windowStartDay(startDate) {
  const isDateValue = startDate instanceof Date;
  if (!isDateValue) return false;
  const ms = startDate.getTime();
  const isRealDate = Number.isFinite(ms);
  if (!isRealDate) return false;
  return bankDayOfInstant(startDate);
}
function windowMessage(label, before, after) {
  const dropped = before - after;
  const detail = `before=${String(before)} after=${String(after)} dropped=${String(dropped)}`;
  if (dropped === 0) return `window ${label}: every row in range (${detail})`;
  return `window ${label}: trimmed to requested range (${detail})`;
}
var UNDATED_MS = 0;
function isUndated(ms) {
  const isReadable = Number.isFinite(ms);
  if (!isReadable) return true;
  return ms <= UNDATED_MS;
}
function isInWindow(txn, startDay) {
  const parsed = bankMomentOfInstant(txn.date);
  const ms = parsed.valueOf();
  if (isUndated(ms)) return true;
  const day = parsed.format(BANK_DAY_FORMAT);
  return day >= startDay;
}
function filterToWindow(txns, startDay) {
  return txns.filter((t) => isInWindow(t, startDay));
}
function reportWindow(label, before, after) {
  const message = windowMessage(label, before, after);
  const isTotalWipe = before > 0 && after === 0;
  if (isTotalWipe) LOG22.warn({ message });
  else LOG22.debug({ message });
  return true;
}
function applyStartWindow(args) {
  const startDay = windowStartDay(args.startDate);
  if (startDay === false) return { kept: args.txns, dropped: 0 };
  const kept = filterToWindow(args.txns, startDay);
  const before = args.txns.length;
  reportWindow(args.label, before, kept.length);
  return { kept, dropped: before - kept.length };
}
var StartWindow_default = applyStartWindow;

// src/Scrapers/Pipeline/Mediator/Scrape/TxnDedup.ts
var LOG23 = getDebug(import.meta.url);
var KEY_SEP = "\0";
function fieldText(txn, field) {
  const bag = txn;
  const value = bag[field];
  const isText2 = typeof value === "string";
  if (isText2) return value;
  const isScalar = typeof value === "number" || typeof value === "boolean";
  return isScalar ? String(value) : "";
}
function rowKey(txn, keyFields) {
  return keyFields.map((f) => fieldText(txn, f)).join(KEY_SEP);
}
function rowContent(txn) {
  // [family-budget patch, with 1/2] compare the mapped line only, as before rawTransaction was kept
  const { rawTransaction, ...mapped } = txn;
  return JSON.stringify(mapped);
}
function isRedundant(seen, key, content) {
  const contents = seen.get(key) ?? /* @__PURE__ */ new Set();
  const isRepeat = contents.has(content);
  contents.add(content);
  seen.set(key, contents);
  return isRepeat;
}
function isAdmitted(seen, txn, keyFields) {
  const key = rowKey(txn, keyFields);
  const content = rowContent(txn);
  return !isRedundant(seen, key, content);
}
function countCollisions(seen) {
  const surplus = [...seen.values()].map((c) => c.size - 1);
  return surplus.reduce((a, b) => a + b, 0);
}
function dedupMessage(label, result) {
  const detail = `kept=${String(result.kept.length)} collapsed=${String(result.collapsed)}`;
  if (result.collisions === 0) return `dedup ${label}: ${detail}`;
  return `dedup ${label}: KEY NOT UNIQUE \u2014 collisions=${String(result.collisions)} (${detail})`;
}
function reportDedup(label, result) {
  const message = dedupMessage(label, result);
  if (result.collisions > 0) LOG23.warn({ message });
  else LOG23.debug({ message });
  return true;
}
function collapseDuplicates(args) {
  const isEnabled = args.keyFields.length > 0;
  if (!isEnabled) return { kept: args.txns, collapsed: 0, collisions: 0 };
  const seen = /* @__PURE__ */ new Map();
  const kept = args.txns.filter((t) => isAdmitted(seen, t, args.keyFields));
  const collapsed = args.txns.length - kept.length;
  const result = { kept, collapsed, collisions: countCollisions(seen) };
  reportDedup(args.label, result);
  return result;
}
var TxnDedup_default = collapseDuplicates;

// src/Transactions.ts
var TransactionTypes = /* @__PURE__ */ ((TransactionTypes2) => {
  TransactionTypes2["Normal"] = "normal";
  TransactionTypes2["Installments"] = "installments";
  return TransactionTypes2;
})(TransactionTypes || {});
var TransactionStatuses = /* @__PURE__ */ ((TransactionStatuses2) => {
  TransactionStatuses2["Completed"] = "completed";
  TransactionStatuses2["Pending"] = "pending";
  return TransactionStatuses2;
})(TransactionStatuses || {});

// src/Scrapers/Pipeline/Registry/WK/ScrapeProviderFields.ts
var MEMO_FIELDS = [
  "moreInfo",
  // Isracard / Amex — 73 of 279 rows
  "AdditionalData",
  // Leumi UC_SO_27 — 17 of 65 rows ("העברה מאת: …")
  "OperationDescription2",
  // Discount — 598 of 626 rows ("חיוב")
  "OperationDescription3"
  // Discount — 189 of 626 rows
];
var CATEGORY_FIELDS = [
  "branchCodeDesc",
  // VisaCal merchant sector — 1233 of 1305 rows
  "transactionDescription",
  // Isracard / Amex — 285 of 285 rows
  "CategoryDescription"
  // Discount — 231 of 626 rows ("העברות")
];
var CHARGED_CURRENCY_FIELDS = [
  "debCrdCurrencySymbol",
  // VisaCal — 1305 of 1305 rows
  "billingAmountCurrencySymbol"
  // Isracard / Amex — 285 of 285 rows
];
var PROVIDER_ANNOTATION_FIELDS = {
  memo: MEMO_FIELDS,
  category: CATEGORY_FIELDS,
  chargedCurrency: CHARGED_CURRENCY_FIELDS
};
var ScrapeProviderFields_default = PROVIDER_ANNOTATION_FIELDS;

// src/Scrapers/Pipeline/Registry/WK/ScrapeTxnIdentifierFields.ts
var TXN_IDENTIFIER_FIELDS = [
  "bancsIdentifier",
  "mizrahiIdentifier",
  // Mizrahi — legacy composite id, synthesized by MizrahiShapeIdentifier
  "OperationNumber",
  "trnIntId",
  "identifier",
  "id",
  "referenceNumber",
  // Beinleumi (FIBI group) — account-scoped running sequence number on
  // `transactions/list` rows. Ranked above `reference` because measurement
  // on captured responses shows `reference` is a counterparty/instruction
  // reference, not a per-row key: one response carried 42 rows sharing only
  // 9 distinct values, the worst repeating 15 times (a recurring salary
  // transfer keeps one reference across months). `counter` was unique in
  // every capture that carries it (41/41, 44/44) and named the same
  // transaction across two runs of differing windows (41/41 matched), so it
  // must win when both are present — the same precedence rule FITID has
  // over ReferenceNumberLong below.
  //
  // `reference` stays as the fallback: the provider only began emitting
  // `counter` between the 2026-08-08 and 2026-08-10 captures, so older
  // responses still resolve through it.
  //
  // Safe to rank globally despite the generic name: `"counter"` appears as
  // a JSON key in 2 of 10,471 captured response files, both Beinleumi, and
  // in none of the 9,357 files captured from the other eleven banks.
  "counter",
  "reference",
  "txnId",
  "confirmationNumber",
  "movementId",
  "transactionId",
  // Phase F additions (2026-05-13) — bank-specific per-txn unique IDs
  // surfaced by the cross-bank verification run. Every Israeli bank
  // emits a stable `Asmachta`-style ID; the auto-mapper just needed
  // the alias list to recognise them.
  "seqVoucherNumber",
  // Isracard / Amex — vouchers + approvals
  "voucherNumber",
  // Isracard / Amex — backup numeric ID
  "seqConfirmationNumber",
  // Isracard approvedTransactions — long-form ID
  "uid",
  // Max — base-X txn UID
  "arn",
  // Max — acquirer reference number
  "authorizationNumber",
  // Max — bank authorization id
  "Urn",
  // Discount — operation-record URN
  "runtimeReferenceId",
  // Max — runtimeReference.id top-level alias
  // Leumi — OFX "Financial Institution Transaction ID". Measured against
  // captured UC_SO_27 responses: FITID is unique per row in every
  // response, whereas the coarser `ReferenceNumberLong` below repeats
  // within any response carrying five or more rows. FITID must therefore
  // win when both are present.
  "FITID",
  "ReferenceNumberLong",
  // Leumi — UC_SO_27 reference; NOT per-txn unique
  "MC02AsmahtaMekoritEZ"
  // Mizrahi reference (Mizrahi-only key, appended last)
];
var ScrapeTxnIdentifierFields_default = TXN_IDENTIFIER_FIELDS;

// src/Scrapers/Pipeline/Registry/WK/ScrapeFieldMappings.ts
var PIPELINE_WELL_KNOWN_TXN_FIELDS = {
  date: [
    "bancsDate",
    "OperationDate",
    "trnPurchaseDate",
    "fullPurchaseDate",
    "fullPurchaseDateOutbound",
    "purchaseDate",
    "purchaseDateOutbound",
    "fullPaymentDate",
    "paymentDate",
    "date",
    "transactionDate",
    "txnDate",
    "dateOfRegistration",
    "dateOfBusinessDay",
    "operationDate",
    "eventDate",
    "valueDate",
    "movementTimestamp",
    "bookingDate",
    "effectiveDate",
    // Leumi WCF `UC_SO_27_GetBusinessAccountTrx` rows carry the txn
    // date as `DateUTC` (ISO). Appended LAST so banks with an earlier
    // alias keep matching theirs first; only Leumi's rows (which have
    // no other WK.date alias) resolve to it. Without it autoMapTransaction
    // rejects every Leumi txn as empty-date. Exact case-insensitive match
    // so it never collides with `EffectiveDateUTC`/`AsOfDateUTC`.
    "DateUTC",
    // Mizrahi `SkyOSH/get428Index` rows. Every `MC02*` key is Mizrahi-only,
    // so appending it last changes no other bank's match.
    "MC02PeulaTaaEZ"
  ],
  processedDate: [
    "bancsProcessedDate",
    "ValueDate",
    "debCrdDate",
    "processedDate",
    "billingDate",
    "settlementDate",
    "MC02ErehTaaEZ"
    // Mizrahi value date (see `date`)
  ],
  amount: [
    "bancsAmount",
    "OperationAmount",
    "trnAmt",
    "dealSum",
    "dealSumOutbound",
    "paymentSum",
    "paymentSumOutbound",
    "amount",
    "actualPaymentAmount",
    "chargedAmount",
    "transactionAmount",
    "ilsAmount",
    // Isracard `approvedTransactions` rows carry the billed amount under
    // `ilsBillingAmount`. Without this alias the auto-mapper falls back
    // to `creditAmount - debitAmount = 0` and the today-pending charge
    // surfaces with a phantom `0` amount (Phase F evidence 2026-05-13).
    "ilsBillingAmount",
    "eventAmount",
    "movementAmount",
    "MC02SchumEZ"
    // Mizrahi signed amount (see `date`)
  ],
  debitAmount: ["debitAmount", "debit", "chargeAmount"],
  creditAmount: ["creditAmount", "credit", "incomeAmount"],
  originalAmount: [
    "OperationAmount",
    "amtBeforeConvAndIndex",
    "originalAmount",
    "dealSumOutbound",
    "paymentSumOutbound",
    "billingAmount"
  ],
  description: [
    "bancsDescription",
    "OperationDescriptionToDisplay",
    "merchantName",
    "fullSupplierNameHeb",
    "fullSupplierNameOutbound",
    "businessName",
    "description",
    "transDesc",
    "memo",
    "activityDescription",
    "MC02TnuaTeurEZ"
    // Mizrahi description (see `date`)
  ],
  identifier: [...ScrapeTxnIdentifierFields_default],
  currency: [
    "bancsCurrency",
    "trnCurrencySymbol",
    "currency",
    // Amex/Isracard DigitalV3 — ISO-4217 text must win over the sibling
    // `originalCurrency`, which carries a numeric enum (0=ILS, 19=USD,
    // 100=EUR) on the same row. See issue #614.
    "originalCurrencyIso",
    "originalCurrency",
    "currencyCode",
    "movementCurrency"
  ],
  direction: ["creditDebit", "direction", "debitCreditIndicator"],
  ...ScrapeProviderFields_default,
  voidIndicators: ["dealSumType"],
  shekelAliases: ["\u05E9\u05D7", '\u05E9"\u05D7', "NIS", "\u20AA"]};
var ScrapeFieldMappings_default = PIPELINE_WELL_KNOWN_TXN_FIELDS;

// src/Scrapers/Pipeline/Registry/WK/ScrapeWK.ts
var KNOWN_DATE_FORMATS = [
  "YYYYMMDD",
  "YYYY-MM-DD",
  "DD/MM/YYYY",
  "YYYY-MM-DDTHH:mm:ss",
  "DD-MM-YYYY",
  "YYYY.MM.DD",
  "DD.MM.YYYY",
  "YYYY.MM.DDTHH:mm:ss"
];

// src/Scrapers/Pipeline/Mediator/Scrape/AutoMapperFacade/AutoMapperTypes.ts
var DEFAULT_CURRENCY = "ILS";
var MAX_SEARCH_DEPTH = 10;

// src/Scrapers/Pipeline/Mediator/Scrape/BfsFieldSearch/BfsFieldSearch.Match.ts
function isSearchableObject(val) {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}
function validateScalarMatch(record, originalKey, wkName) {
  const val = record[originalKey];
  const isScalar = typeof val === "string" || typeof val === "number";
  if (!isScalar) return fail("GENERIC" /* Generic */, "not scalar");
  return succeed({ originalKey, value: val, matchingKey: wkName });
}
function tryMatchWk(record, recordKeys, wkName) {
  const wkLower = wkName.toLowerCase();
  const originalKey = recordKeys.find((k) => k.toLowerCase() === wkLower);
  if (!originalKey) return fail("GENERIC" /* Generic */, "key not found");
  return validateScalarMatch(record, originalKey, wkName);
}
function matchField(record, fieldNames) {
  const recordKeys = Object.keys(record);
  const tryWk = (wk) => tryMatchWk(record, recordKeys, wk);
  const results = fieldNames.map(tryWk);
  const hit = results.find(isOk);
  return hit ?? fail("GENERIC" /* Generic */, "no WK match");
}
function matchFieldInRecord(record, fieldNames) {
  const result = matchField(record, fieldNames);
  if (!isOk(result)) return false;
  return result.value.value;
}

// src/Scrapers/Pipeline/Mediator/Scrape/BfsFieldSearch/BfsFieldSearch.Flatten.ts
function buildBfsChildren(record, depth) {
  const nextDepth = depth + 1;
  const recordValues = Object.values(record);
  return recordValues.filter(isSearchableObject).map((child2) => ({ value: child2, depth: nextDepth }));
}
function enqueueChildren(record, depth, queue) {
  if (depth >= MAX_SEARCH_DEPTH) return false;
  const children2 = buildBfsChildren(record, depth);
  queue.push(...children2);
  return true;
}
function bfsOneLevel(items) {
  const next = [];
  for (const item of items) enqueueChildren(item.value, item.depth, next);
  return next;
}
function bfsAccumulate(current, accum) {
  if (current.length === 0) return accum;
  const merged = [...accum, ...current];
  const next = bfsOneLevel(current);
  return bfsAccumulate(next, merged);
}
function flattenObjectTree(root) {
  const seed = [{ value: root, depth: 0 }];
  const all = bfsAccumulate(seed, []);
  return all.map((entry) => entry.value);
}
var BfsFieldSearch_Flatten_default = flattenObjectTree;

// src/Scrapers/Pipeline/Mediator/Scrape/BfsFieldSearch/BfsFieldSearch.ts
function findInFlattenedTree(obj, fieldNames) {
  const allObjects = BfsFieldSearch_Flatten_default(obj);
  const results = allObjects.map((o) => matchFieldInRecord(o, fieldNames));
  const hit = results.find((r) => r !== false);
  return hit ?? false;
}
function findFieldValue(obj, fieldNames) {
  const rootHit = matchFieldInRecord(obj, fieldNames);
  if (rootHit !== false) return rootHit;
  return findInFlattenedTree(obj, fieldNames);
}
function collectFromArray(arr, fieldNames) {
  return arr.flatMap((item) => collectFieldValuesDeep(item, fieldNames));
}
function collectChildHits(record, fieldNames) {
  const children2 = Object.values(record);
  return children2.flatMap((c) => collectFieldValuesDeep(c, fieldNames));
}
function collectFieldValuesFromRecord(record, fieldNames) {
  const direct = matchFieldInRecord(record, fieldNames);
  const hereHits = direct === false ? [] : [direct];
  const childHits = collectChildHits(record, fieldNames);
  return [...hereHits, ...childHits];
}
function collectFieldValuesDeep(value, fieldNames) {
  if (Array.isArray(value)) return collectFromArray(value, fieldNames);
  if (value === null || typeof value !== "object") return [];
  return collectFieldValuesFromRecord(value, fieldNames);
}
function findAllFieldValues(obj, fieldNames) {
  const hits = collectFieldValuesDeep(obj, fieldNames);
  return hits.filter((h) => h !== false);
}

// src/Scrapers/Pipeline/Mediator/Scrape/Coercion/Coercion.ts
function pickRawString(val) {
  if (typeof val === "string") return val;
  if (typeof val === "number") return String(val);
  return "";
}
var MIN_PLAUSIBLE_YEAR = 1900;
function keepAsIs(s) {
  return s;
}
function coerceString(val, transform = keepAsIs, fallback = "") {
  if (val === false) return fallback;
  const s = pickRawString(val);
  const out = s === "" ? "" : transform(s);
  return out === "" ? fallback : out;
}
function coerceNumber(val, fallback) {
  if (typeof val === "number") return val;
  if (typeof val !== "string") return fallback;
  if (val.trim() === "") return fallback;
  const parsed = Number(val);
  if (Number.isNaN(parsed)) return fallback;
  return parsed;
}
function parseAutoDate(dateStr) {
  const parsed = parseInBankZone(dateStr, KNOWN_DATE_FORMATS, true);
  if (!parsed.isValid()) return dateStr;
  if (parsed.year() < MIN_PLAUSIBLE_YEAR) return "";
  return parsed.toISOString();
}

// src/Scrapers/Pipeline/Mediator/Scrape/TxnMapper/RestoredFields.ts
var INSTALLMENTS_KEYWORD = "\u05EA\u05E9\u05DC\u05D5\u05DD";
function asText2(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed === "" ? false : trimmed;
}
function isAbsent(value) {
  return value === void 0 || value === null;
}
function areSaneOrdinals(number, total) {
  if (!Number.isInteger(number) || !Number.isInteger(total)) return false;
  if (number <= 0 || total <= 0) return false;
  return number <= total;
}
function twoOrdinals(text) {
  const matches = text.match(/\d+(?:[.,]\d+)?/g);
  if (matches === null || matches.length < 2) return false;
  const number = Number(matches[0]);
  const total = Number(matches[1]);
  return areSaneOrdinals(number, total) ? { number, total } : false;
}
function beneficiaryPart(value, suffix) {
  const text = asText2(value);
  return text === false ? "" : `${text}${suffix}`;
}
function beneficiaryParts(details) {
  const parts = [
    beneficiaryPart(details.partyHeadline, ""),
    beneficiaryPart(details.partyName, "."),
    beneficiaryPart(details.messageHeadline, ""),
    beneficiaryPart(details.messageDetail, ".")
  ];
  return parts.filter((p) => p !== "");
}
function beneficiaryMemo(raw) {
  const block = raw.beneficiaryDetailsData;
  if (typeof block !== "object" || block === null) return false;
  const details = block;
  const parts = beneficiaryParts(details);
  if (parts.length === 0) return false;
  return parts.join(" ");
}
function commentMemo(raw) {
  const comment = raw.transTypeCommentDetails;
  if (!Array.isArray(comment)) return asText2(comment);
  const joined2 = comment.join(", ");
  return asText2(joined2);
}
function aliasMemo(raw) {
  const hits = ScrapeFieldMappings_default.memo.map((alias) => asText2(raw[alias]));
  return hits.find((hit) => hit !== false) ?? false;
}
function resolveMemo(raw) {
  const beneficiary = beneficiaryMemo(raw);
  if (beneficiary !== false) return beneficiary;
  const alias = aliasMemo(raw);
  if (alias !== false) return alias;
  return commentMemo(raw);
}
function explicitInstallments(raw) {
  const explicitTotal = raw.numOfPayments ?? raw.numberOfPayments;
  if (isAbsent(explicitTotal)) return false;
  const total = Number(explicitTotal);
  const number = isAbsent(raw.numOfPayments) ? 1 : Number(raw.curPaymentNum);
  return areSaneOrdinals(number, total) ? { number, total } : false;
}
function noteInstallments(raw) {
  const note = asText2(raw.moreInfo);
  if (note === false) return false;
  if (!note.includes(INSTALLMENTS_KEYWORD)) return false;
  return twoOrdinals(note);
}
function resolveInstallments(raw) {
  const explicit = explicitInstallments(raw);
  if (explicit !== false) return explicit;
  return noteInstallments(raw);
}
var PENDING_MARKERS = [
  // Hapoalim: a row the bank has not given a serial number yet.
  (raw) => raw.serialNumber === 0,
  // A purchase row that has not yet been assigned a debit date.
  (raw) => "trnPurchaseDate" in raw && raw.debCrdDate === void 0,
  // Mizrahi `get428Index`: today's movement, not yet posted. The key is
  // Mizrahi-only, and only `true` marks a row.
  (raw) => raw.IsTodayTransaction === true
];
function resolvePending(raw) {
  const isPending = PENDING_MARKERS.some((marker) => marker(raw));
  return isPending ? "pending" /* Pending */ : false;
}
function rowState(raw) {
  const restored = {};
  const status = resolvePending(raw);
  if (status !== false) restored.status = status;
  const installments = resolveInstallments(raw);
  if (installments !== false) restored.installments = installments;
  return restored;
}
function resolveType(installments, fallback) {
  return installments === void 0 ? fallback : "installments" /* Installments */;
}
function restoreProviderFields(raw, fallbackType) {
  const state = rowState(raw);
  const memo = resolveMemo(raw);
  const type = resolveType(state.installments, fallbackType);
  return memo === false ? { ...state, type } : { ...state, memo, type };
}

// src/Scrapers/Pipeline/Mediator/Scrape/TxnMapper/TxnCurrency.ts
var SHEKEL_ALIASES = new Set(ScrapeFieldMappings_default.shekelAliases);
function hasUsableValue(entry) {
  const value = entry[1];
  return typeof value !== "string" || value.trim() !== "";
}
function matchUsableCurrency(record) {
  const entries = Object.entries(record);
  const usable = entries.filter(hasUsableValue);
  const cleaned = Object.fromEntries(usable);
  return matchFieldInRecord(cleaned, ScrapeFieldMappings_default.currency);
}
function findInNestedRecords(raw) {
  const nested = BfsFieldSearch_Flatten_default(raw).slice(1);
  const record = nested.find((r) => matchUsableCurrency(r) !== false);
  if (record === void 0) return false;
  return matchUsableCurrency(record);
}
function findCurrencyHit(raw) {
  const rootHit = matchUsableCurrency(raw);
  if (rootHit !== false) return rootHit;
  return findInNestedRecords(raw);
}
function normalizeCurrency(raw) {
  if (SHEKEL_ALIASES.has(raw)) return "ILS";
  return raw;
}

// src/Scrapers/Pipeline/Mediator/Scrape/TxnMapper/TxnSign.ts
function maybeNegateAmount(amount, isCardTxn) {
  if (!isCardTxn) return amount;
  if (amount === 0) return 0;
  return -amount;
}
var DIRECTION_CODE_CONVENTIONS = [
  { field: "eventActivityTypeCode", inbound: 1, outbound: 2 }
];
function directionByConvention(raw, convention) {
  const code = matchFieldInRecord(raw, [convention.field]);
  if (code === convention.outbound) return "outbound";
  if (code === convention.inbound) return "inbound";
  return "unknown";
}
function codedDirectionOf(raw) {
  const read = (convention) => directionByConvention(raw, convention);
  const results = DIRECTION_CODE_CONVENTIONS.map(read);
  const decided = results.find((d) => d !== "unknown");
  return decided ?? "unknown";
}
function negativeMagnitude(amount) {
  if (amount === 0) return 0;
  return -Math.abs(amount);
}
function applyDirectionWk(raw, amount) {
  const coded = codedDirectionOf(raw);
  if (coded === "outbound") return negativeMagnitude(amount);
  if (coded === "inbound") return Math.abs(amount);
  const direction = findFieldValue(raw, ScrapeFieldMappings_default.direction);
  if (typeof direction !== "string") return amount;
  if (!/^debit$/i.test(direction)) return amount;
  return negativeMagnitude(amount);
}
function isPartiallySignedCredit(amount, original) {
  const isAmountNegative = amount < 0;
  const isOriginalNegative = original < 0;
  return isAmountNegative !== isOriginalNegative;
}
function signCardAmount(amount, ctx) {
  const normalised = ctx.isCredit ? -Math.abs(amount) : amount;
  const negated = maybeNegateAmount(normalised, ctx.isCard);
  return applyDirectionWk(ctx.raw, negated);
}
function signCardAmounts(args) {
  const isCredit = args.isCard && isPartiallySignedCredit(args.amount, args.original);
  const ctx = { raw: args.raw, isCard: args.isCard, isCredit };
  const amtNum = signCardAmount(args.amount, ctx);
  return { amtNum, origNum: signCardAmount(args.original, ctx) };
}
var TxnSign_default = signCardAmounts;

// src/Scrapers/Pipeline/Mediator/Scrape/TxnMapper/TxnMapper.ts
var LOG24 = getDebug(import.meta.url);
function coerceIdentifier(val) {
  if (typeof val === "number") return val;
  if (typeof val === "string" && val.length > 0 && val !== "0") return val;
  return false;
}
function resolveAmount(raw, singleAmount) {
  if (singleAmount !== false) return coerceNumber(singleAmount, 0);
  const debit = findFieldValue(raw, ScrapeFieldMappings_default.debitAmount);
  const credit = findFieldValue(raw, ScrapeFieldMappings_default.creditAmount);
  const debitNum = coerceNumber(debit, 0);
  const creditNum = coerceNumber(credit, 0);
  return creditNum - debitNum;
}
function isMappableTxn(dateIso, amount) {
  if (dateIso === "") return false;
  if (!Number.isFinite(amount)) return false;
  const ms = new Date(dateIso).getTime();
  if (Number.isNaN(ms)) return false;
  return true;
}
var RAW_FIELD_LOOKUPS = {
  date: ScrapeFieldMappings_default.date,
  processedDate: ScrapeFieldMappings_default.processedDate,
  amount: ScrapeFieldMappings_default.amount,
  originalAmount: ScrapeFieldMappings_default.originalAmount,
  description: ScrapeFieldMappings_default.description,
  identifier: ScrapeFieldMappings_default.identifier,
  voidField: ScrapeFieldMappings_default.voidIndicators,
  category: ScrapeFieldMappings_default.category,
  chargedCurrency: ScrapeFieldMappings_default.chargedCurrency
};
function buildRawFieldMapper(raw) {
  return ([key, wk]) => [key, findFieldValue(raw, wk)];
}
function extractRawTxnFields(raw) {
  const entries = Object.entries(RAW_FIELD_LOOKUPS);
  const mapper = buildRawFieldMapper(raw);
  const mapped = entries.map(mapper);
  const lookedUp = Object.fromEntries(mapped);
  return { ...lookedUp, currency: findCurrencyHit(raw) };
}
function computeAmounts(raw, fields, isCard2) {
  const amount = resolveAmount(raw, fields.amount);
  const original = coerceNumber(fields.originalAmount, amount);
  return TxnSign_default({ raw, amount, original, isCard: isCard2 });
}
function resolveTxnSuffix(fields) {
  const rawCurr = coerceString(fields.currency, void 0, DEFAULT_CURRENCY);
  const rawId = coerceIdentifier(fields.identifier);
  return { originalCurrency: normalizeCurrency(rawCurr), identifier: rawId || void 0 };
}
function resolveTxnEnrichment(fields) {
  const category = coerceString(fields.category).trim();
  const charged = coerceString(fields.chargedCurrency).trim();
  return {
    category: category || void 0,
    chargedCurrency: charged === "" ? void 0 : normalizeCurrency(charged)
  };
}
function buildTxnBase(input) {
  return {
    type: "normal" /* Normal */,
    ...input.dates,
    originalAmount: input.amounts.origNum,
    chargedAmount: input.amounts.amtNum,
    description: coerceString(input.fields.description),
    status: "completed" /* Completed */
  };
}
function buildMappedTxn(input) {
  const base = buildTxnBase(input);
  const restored = restoreProviderFields(input.raw, base.type);
  const suffix = resolveTxnSuffix(input.fields);
  // [family-budget patch 1/2] keep the bank's own row, so fields the generic mapper misses
  // (Max: charge date, installments) can be read by src/engine/maxMap.js
  return { ...base, ...suffix, ...resolveTxnEnrichment(input.fields), ...restored, rawTransaction: input.raw };
}
function rejectMappedTxn() {
  LOG24.debug({ message: "autoMapTransaction: rejected invalid date or amount" });
  return false;
}
function autoMapTransaction(raw, isCardIssuer) {
  const fields = extractRawTxnFields(raw);
  const dateStr = coerceString(fields.date, parseAutoDate);
  const procStr = coerceString(fields.processedDate, parseAutoDate, dateStr);
  const isCard2 = isCardIssuer ?? Boolean(fields.voidField);
  const amounts = computeAmounts(raw, fields, isCard2);
  if (!isMappableTxn(dateStr, amounts.amtNum)) return rejectMappedTxn();
  return buildMappedTxn({ dates: { date: dateStr, processedDate: procStr }, amounts, fields, raw });
}
var TxnMapper_default = autoMapTransaction;

// src/Scrapers/Pipeline/Mediator/Scrape/CoverageAudit/TerminationEvidence.ts
var DOUBT_NONE = 0;
var DOUBT_SUFFICIENT = 1;
var DOUBT_LOSS = 2;
var TERMINATION_DOUBT = /* @__PURE__ */ new Map([
  ["exhausted", DOUBT_NONE],
  ["predicateStop", DOUBT_SUFFICIENT],
  ["cursorRepeat", DOUBT_LOSS],
  ["pageCeiling", DOUBT_LOSS]
]);
function doubtOf(termination) {
  return TERMINATION_DOUBT.get(termination) ?? DOUBT_LOSS;
}
function isLossyTermination(termination) {
  const isLossy = doubtOf(termination) >= DOUBT_LOSS;
  return isLossy;
}
function worseTermination(held, incoming) {
  const isIncomingWorse = doubtOf(incoming) > doubtOf(held);
  return isIncomingWorse ? incoming : held;
}

// src/Scrapers/Pipeline/Mediator/Scrape/CoverageAudit/WindowCoverage.ts
var LOG25 = getDebug(import.meta.url);
var UNPROVEN_EMPTY = {
  verdict: "unproven",
  requestedStartReadable: true,
  oldest: "",
  gapDays: 0
};
var DAY = BANK_DAY_FORMAT;
function rowDay(row) {
  const record = row;
  const hit = findFieldValue(record, ScrapeFieldMappings_default.date);
  if (hit === false) return "";
  const raw = String(hit);
  const iso = parseAutoDate(raw);
  const asMoment = bankMomentOfInstant(iso, true);
  return asMoment.isValid() ? asMoment.format(DAY) : "";
}
function oldestOf(rows) {
  const days = rows.map(rowDay);
  const usable = days.filter((d) => d !== "");
  if (usable.length === 0) return "";
  const [first] = usable;
  return usable.reduce((a, b) => a < b ? a : b, first);
}
function gapOf(requestedStart, oldest) {
  const from = parseInBankZone(requestedStart, DAY);
  const to = parseInBankZone(oldest, DAY);
  const days = to.diff(from, "days");
  return Math.max(days, 0);
}
function windowMessage2(label, result) {
  if (result.verdict === "covered") return `window ${label}: covered`;
  if (!result.requestedStartReadable) {
    return `window ${label}: UNPROVEN \u2014 requested start unreadable`;
  }
  if (result.oldest === "") return `window ${label}: UNPROVEN \u2014 no row carried a usable date`;
  const gap = `gapDays=${String(result.gapDays)}`;
  return `window ${label}: UNPROVEN \u2014 oldest=${result.oldest} ${gap}`;
}
function reportWindow2(label, result) {
  const message = windowMessage2(label, result);
  if (result.verdict === "covered") LOG25.debug({ message });
  else LOG25.warn({ message });
  return result;
}
function reportUnreadableStart(label, oldest) {
  const result = {
    verdict: "unproven",
    requestedStartReadable: false,
    oldest,
    gapDays: 0
  };
  return reportWindow2(label, result);
}
function measuredResult(requestedStart, oldest) {
  const gapDays = gapOf(requestedStart, oldest);
  const verdict = gapDays === 0 ? "covered" : "unproven";
  return { verdict, requestedStartReadable: true, oldest, gapDays };
}
function assessWindowCoverage(args) {
  const oldest = oldestOf(args.rows);
  const requestedStart = bankDayOfInstant(args.requestedStart);
  if (requestedStart === false) return reportUnreadableStart(args.label, oldest);
  if (oldest === "") return reportWindow2(args.label, UNPROVEN_EMPTY);
  const measured = measuredResult(requestedStart, oldest);
  return reportWindow2(args.label, measured);
}

// src/Scrapers/Pipeline/Mediator/Scrape/Multiset.ts
function tallyBy(items, keyOf3) {
  const counts = /* @__PURE__ */ new Map();
  const keys = items.map(keyOf3).filter((key) => key !== false);
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}
function maxMerge(tallies) {
  const merged = /* @__PURE__ */ new Map();
  const entries = tallies.flatMap((tally2) => [...tally2]);
  for (const [key, count] of entries) {
    const best = Math.max(merged.get(key) ?? 0, count);
    merged.set(key, best);
  }
  return merged;
}

// src/Scrapers/Pipeline/Mediator/Scrape/RawOverlap.ts
var LOG26 = getDebug(import.meta.url);
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  const isPlainObject2 = value !== null && typeof value === "object";
  if (!isPlainObject2) return value;
  const entries = Object.entries(value);
  entries.sort((a, b) => a[0] < b[0] ? -1 : 1);
  const ordered = {};
  for (const [key, nested] of entries) ordered[key] = canonical(nested);
  return ordered;
}
function keyOf2(row) {
  const ordered = canonical(row);
  return JSON.stringify(ordered);
}
function tally(rows) {
  return tallyBy(rows, keyOf2);
}
function keepRow(row, budget) {
  const key = keyOf2(row);
  const held = budget.get(key) ?? 0;
  if (held === 0) return true;
  budget.set(key, held - 1);
  return false;
}
function selectFresh(incoming, budget) {
  return incoming.filter((row) => keepRow(row, budget));
}
function dropOverlap(args) {
  const budget = tally(args.collected);
  const kept = selectFresh(args.incoming, budget);
  const dropped = args.incoming.length - kept.length;
  const counts = `dropped=${String(dropped)} kept=${String(kept.length)}`;
  LOG26.debug({ message: `overlap ${args.label}: ${counts}` });
  return { kept, dropped };
}

// src/Scrapers/Pipeline/Mediator/Scrape/OverlapMerge.ts
function buildOverlapMerge(label) {
  return (held, incoming) => {
    const fresh = dropOverlap({ collected: held, incoming, label });
    return [...held, ...fresh.kept];
  };
}

// src/Scrapers/Pipeline/Types/WindowNarrowing.ts
var BACKFILL_EXCLUSION = Object.freeze({
  periodEnumeration: "provider period is indivisible \u2014 a gap inside one billing period has no narrower request",
  lowerBoundOnly: "provider accepts no upper bound to move",
  providerCursor: "walk is driven by a provider cursor, not by dates"
});

// src/Scrapers/Pipeline/Mediator/Scrape/WindowBackfillBlocks.ts
var MAX_BACKFILL_ASKS = 12;
function isDisabled(args) {
  return args.env?.windowBackfillOff ?? activeEnvironment().windowBackfillOff;
}
function hasUnreadableStart(args) {
  return !args.coverage.requestedStartReadable;
}
function isCovered(args) {
  return args.coverage.verdict === "covered";
}
function hasNoUsableDate(args) {
  return args.coverage.oldest === "";
}
function cannotNarrow(args) {
  return args.stance !== "windowEnd";
}
function exclusionText(args) {
  const stance = args.stance;
  return BACKFILL_EXCLUSION[stance];
}
function hitCeiling(args) {
  return args.attempt >= MAX_BACKFILL_ASKS;
}
function fixed(text) {
  return () => text;
}
var BLOCK_RULES = Object.freeze([
  {
    stop: "requestedStartUnreadable",
    blocks: hasUnreadableStart,
    reason: fixed("requested start unreadable")
  },
  { stop: "covered", blocks: isCovered, reason: fixed("window covered") },
  {
    stop: "backfillDisabled",
    blocks: isDisabled,
    reason: fixed("disabled by WINDOW_BACKFILL=off")
  },
  {
    stop: "noRowCarriedAUsableDate",
    blocks: hasNoUsableDate,
    reason: fixed("no row carried a usable date")
  },
  { stop: "backfillNotSupportedForBank", blocks: cannotNarrow, reason: exclusionText },
  {
    stop: "backfillCeilingReached",
    blocks: hitCeiling,
    reason: fixed(`reached the ${String(MAX_BACKFILL_ASKS)}-request ceiling`)
  }
]);
var BOUND_DID_NOT_MOVE = Object.freeze({
  stop: "boundDidNotMove",
  reason: "bound did not move"
});
function blockOf(args) {
  const rule = BLOCK_RULES.find((candidate) => candidate.blocks(args));
  if (rule === void 0) return false;
  return { stop: rule.stop, reason: rule.reason(args) };
}

// src/Scrapers/Pipeline/Mediator/Scrape/WindowBackfill.ts
var LOG27 = getDebug(import.meta.url);
function endOfOldest(oldest) {
  return parseInBankZone(oldest, BANK_DAY_FORMAT).endOf("day").toDate();
}
function isEarlier(next, previous) {
  if (!isSome(previous)) return true;
  return next.getTime() < previous.value.getTime();
}
function report(args, plan) {
  const message = `backfill ${args.label}: ${plan.reason}`;
  const isRoutine = plan.shouldAsk || args.coverage.verdict === "covered";
  if (isRoutine) LOG27.debug({ message });
  else LOG27.warn({ message });
  return plan;
}
function refusalReason(args, block) {
  if (!args.coverage.requestedStartReadable) return block.reason;
  return `gapDays=${String(args.coverage.gapDays)} \u2014 ${block.reason}`;
}
function refuse5(args, block) {
  const reason = refusalReason(args, block);
  const plan = { shouldAsk: false, nextEnd: none(), reason, stop: block.stop };
  return report(args, plan);
}
function accept(args, next, gap) {
  const day = bankDayOfInstant(next);
  const when = day === false ? "unreadable" : day;
  const reason = `${gap} \u2014 re-asking with end=${when}`;
  const plan = { shouldAsk: true, nextEnd: some(next), reason };
  return report(args, plan);
}
function planBackfill(args) {
  const blocked = blockOf(args);
  if (blocked !== false) return refuse5(args, blocked);
  const next = endOfOldest(args.coverage.oldest);
  const didMove = isEarlier(next, args.previousEnd);
  if (!didMove) return refuse5(args, BOUND_DID_NOT_MOVE);
  const gap = `gapDays=${String(args.coverage.gapDays)}`;
  return accept(args, next, gap);
}

// src/Scrapers/Pipeline/Strategy/Fetch/Pagination.ts
var LOG28 = getDebug(import.meta.url);
var MAX_PAGES = 300;
var HALT_MESSAGE = Object.freeze({
  cursorRepeat: "cursor repeated \u2014 the walk stopped making progress",
  pageCeiling: `page ceiling ${String(MAX_PAGES)} reached`
});
function concatPages(held, incoming) {
  return [...held, ...incoming];
}
function advance(args, state, page) {
  const mergedAcc = (args.merge ?? concatPages)(state.acc, page.items);
  const termination = page.nextCursor === false ? page.termination : void 0;
  const seen = nextSeen(state.seen, page.nextCursor);
  return { acc: mergedAcc, cursor: page.nextCursor, page: state.page + 1, seen, termination };
}
function nextSeen(seen, cursor) {
  if (cursor === false) return seen;
  return /* @__PURE__ */ new Set([...seen, JSON.stringify(cursor)]);
}
function isCursorRepeat(next, seen) {
  if (next === false) return false;
  const key = JSON.stringify(next);
  return seen.has(key);
}
function haltCode(next, state) {
  if (isCursorRepeat(next.cursor, state.seen)) return "cursorRepeat";
  if (next.page >= MAX_PAGES) return "pageCeiling";
  return false;
}
function walked(items, termination) {
  return succeed({ items, termination });
}
function halt(acc, code) {
  const message = `pagination halted: ${HALT_MESSAGE[code]} (rows=${String(acc.length)})`;
  LOG28.warn({ message });
  return walked(acc, code);
}
async function advanceOnce(args, state) {
  const pageResult = await args.fetchPage(state.cursor);
  if (!isOk(pageResult)) return pageResult;
  const advanced = advance(args, state, pageResult.value);
  return succeed(advanced);
}
function terminalOf(next, state) {
  if (next.cursor === false) return walked(next.acc, next.termination ?? "exhausted");
  const code = haltCode(next, state);
  return code === false ? false : halt(next.acc, code);
}
function stopBeforeFetch(args, state) {
  const stop2 = args.stop(state.acc);
  if (!isOk(stop2)) return stop2;
  if (!stop2.value) return true;
  return walked(state.acc, "predicateStop");
}
async function continueWalk(args, state, next) {
  const terminal = terminalOf(next, state);
  return terminal === false ? paginateStep(args, next) : terminal;
}
async function paginateStep(args, state) {
  const stopped = stopBeforeFetch(args, state);
  if (stopped !== true) return stopped;
  const stepped = await advanceOnce(args, state);
  if (!isOk(stepped)) return stepped;
  return continueWalk(args, state, stepped.value);
}
function initialState() {
  return { acc: [], cursor: false, page: 0, seen: /* @__PURE__ */ new Set() };
}
async function fetchPaginated(args) {
  const initial = initialState();
  return paginateStep(args, initial);
}
var SCRAPE_CONFIG_SENTINEL = Object.freeze({
  flow: "sms-otp",
  steps: [],
  envelope: {}
});
function buildScopeConfig(secrets) {
  if (Object.keys(secrets).length === 0) return SCRAPE_CONFIG_SENTINEL;
  return Object.freeze({ ...SCRAPE_CONFIG_SENTINEL, secrets });
}
var EMPTY_SECRETS = Object.freeze({});
function buildScrapeScope(args) {
  const session = args.bus.getSessionContext();
  const varsJson = args.vars;
  return {
    carry: { ...session, ...varsJson },
    creds: args.ctx.credentials,
    config: buildScopeConfig(args.secrets ?? EMPTY_SECRETS)
  };
}
function asPlainObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return fail("GENERIC" /* Generic */, "scrape bodyTemplate did not hydrate to an object");
  }
  return succeed(value);
}
function resolveStepBody(args) {
  if (args.bodyTemplate === false) return succeed(args.vars);
  const scope = buildScrapeScope(args);
  const hydrated = GenericBodyTemplate_default(args.bodyTemplate, scope);
  if (!isOk(hydrated)) return hydrated;
  return asPlainObject(hydrated.value);
}
function freshIvHex2() {
  const bytes = randomBytes(16);
  return bytes.toString("hex");
}
function buildPrimedScrapeScope(signer, args) {
  const scope = buildScrapeScope(args);
  const ivHex = freshIvHex2();
  const nowMs = Date.now();
  const tsMs = String(nowMs);
  const carry = { ...scope.carry, tsMs, [signer.ivCarrySlot]: ivHex };
  return { ...scope, carry };
}
function maybeSignBody(body, args) {
  if (args.signer === false) return succeed(body);
  const primedScope = buildPrimedScrapeScope(args.signer, args);
  return RunStepBodySigning_signature_default({ scope: primedScope, body, pathAndQuery: "" });
}
function sha256Hex(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}
function asciiBase64(text) {
  return Buffer.from(text, "ascii").toString("base64");
}
var DIGEST_HASHERS = {
  "sha256-hex": sha256Hex
};
var DIGEST_ENCODERS = {
  base64: asciiBase64
};
function computeBodyDigest(bytes, digest) {
  const hashed = DIGEST_HASHERS[digest.hash](bytes);
  return DIGEST_ENCODERS[digest.encode](`${digest.prefix}${hashed}`);
}
var BodyDigest_default = computeBodyDigest;

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeBodyDigest.ts
function withBodyDigest(opts, body, digest) {
  if (digest === void 0) return opts;
  const serialized = JsonBody_default(body);
  const value = BodyDigest_default(serialized.bytes, digest);
  return { ...opts, extraHeaders: { ...opts.extraHeaders, [digest.header]: value } };
}
var ApiDirectScrapeBodyDigest_default = withBodyDigest;

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeSessionMerge.ts
function mergeSessionContext(bus, patch) {
  const current = bus.getSessionContext();
  return bus.setSessionContext({ ...current, ...patch });
}
var ApiDirectScrapeSessionMerge_default = mergeSessionContext;

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ShapeGuard.ts
function shapeThrew(name, error) {
  const failure = fail("GENERIC" /* Generic */, `shape ${name} threw: ${toError(error).message}`);
  return { ...failure, shapeGuardFailure: true };
}
function guardShape(name, invoke) {
  try {
    const value = invoke();
    return succeed(value);
  } catch (error) {
    return shapeThrew(name, error);
  }
}
function guardShapeProcedure(name, invoke) {
  try {
    return invoke();
  } catch (error) {
    return shapeThrew(name, error);
  }
}
function answerCallbackThrew(name, error) {
  const kind = errorNameOf(error);
  return fail("GENERIC" /* Generic */, `shape ${name} threw: ${kind}`);
}
function guardAnswerCallback(name, invoke) {
  try {
    return invoke();
  } catch (error) {
    return answerCallbackThrew(name, error);
  }
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeResponseSession.ts
function keepAnswer2(seen, headers, status) {
  seen.push({ headers, status });
  return Object.keys(headers).length;
}
function captureAnswer(opts, spec) {
  const seen = [];
  if (spec === void 0) return { opts, seen };
  const names = spec.headers.map((name) => name.toLowerCase());
  const take = keepAnswer2.bind(null, seen);
  const policy = { ...opts.policy, headerSink: { names, take } };
  return { opts: { ...opts, policy }, seen };
}
function storePatch(patch, bus, name) {
  if (!isOk(patch)) return { ...patch, errorMessage: `${name} ${patch.errorMessage}` };
  const wasStored = ApiDirectScrapeSessionMerge_default(bus, patch.value);
  if (!wasStored) return fail("GENERIC" /* Generic */, `${name} session patch refused`);
  return succeed(void 0);
}
function readResponseSession(response, capture, call) {
  const spec = call.responseSession;
  if (!isOk(response) || spec === void 0) return response;
  const stored = applySessionPatch({ response: response.value, capture, spec, call });
  return isOk(stored) ? response : stored;
}
function unseenAnswer(name) {
  return fail("GENERIC" /* Generic */, `${name} response unseen`);
}
function applySessionPatch(input) {
  const { response, capture, spec, call } = input;
  const name = call.call ?? call.queryTag;
  const answer = capture.seen.at(-1);
  if (answer === void 0) return unseenAnswer(name);
  const patch = guardAnswerCallback(
    "responseSession.patch",
    () => spec.patch({ body: response, ...answer, ctx: call.ctx })
  );
  return storePatch(patch, call.bus, name);
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeDispatch.ts
var ARRAY_POST_REFUSALS = [
  { field: "bodyTemplate", message: "scrape bodyTemplate needs object vars" },
  { field: "signer", message: "scrape body signing needs an object" }
];
var GRAPHQL_ARRAY_VARS = "scrape vars must be an object for GraphQL";
function isPostArray(vars) {
  return Array.isArray(vars);
}
function applyBodyCheck(response, name, checkBody) {
  if (!isOk(response) || checkBody === void 0) return response;
  return guardAnswerCallback(name, () => checkBody(response.value));
}
function applyBodyChecks(response, checkBody, operationCheck) {
  const selected = applyBodyCheck(response, "checkBodyByOperation", operationCheck);
  return applyBodyCheck(selected, "checkBody", checkBody);
}
function mayQuoteBank(failure) {
  return failure.httpStatus !== void 0 || failure.messageOnlyFailure === true;
}
function omitBankResponseText(response, name, omitBankText) {
  if (isOk(response) || omitBankText === false || !mayQuoteBank(response)) return response;
  return RunStep_failure_default({ name }, response);
}
async function dispatchRestPost(args, url) {
  const prepared = preparedPost(args);
  if (!isOk(prepared)) return prepared;
  return args.bus.apiPost(url, prepared.value.body, prepared.value.opts);
}
function preparedPost(args) {
  const bodyProc = resolveStepBody(args);
  if (!isOk(bodyProc)) return bodyProc;
  const signedProc = maybeSignBody(bodyProc.value, args);
  if (!isOk(signedProc)) return signedProc;
  const opts = ApiDirectScrapeBodyDigest_default(args.opts, signedProc.value, args.bodyDigest);
  return succeed({ body: signedProc.value, opts });
}
async function dispatchArrayPost(args, url) {
  const refusal2 = ARRAY_POST_REFUSALS.find((r) => args[r.field] !== false);
  if (refusal2 !== void 0) return fail("GENERIC" /* Generic */, refusal2.message);
  return args.bus.apiPost(url, args.vars, args.opts);
}
async function dispatchGraphQl(args) {
  if (isPostArray(args.vars)) return fail("GENERIC" /* Generic */, GRAPHQL_ARRAY_VARS);
  return args.bus.apiQuery(args.queryTag, args.vars, args.opts);
}
async function routeStep(args) {
  if (args.urlTag === false) return dispatchGraphQl(args);
  if (args.method === "GET") return args.bus.apiGet(args.urlTag, args.opts);
  if (isPostArray(args.vars)) return dispatchArrayPost(args, args.urlTag);
  return dispatchRestPost({ ...args, vars: args.vars }, args.urlTag);
}
async function dispatchStep(args) {
  if (args.checkBodyByOperation !== void 0 && args.operation === void 0) {
    return fail("GENERIC" /* Generic */, "scrape operation required for body checks");
  }
  const capture = captureAnswer(args.opts, args.responseSession);
  const response = await routeStep({ ...args, opts: capture.opts });
  const answered = omitBankResponseText(response, args.call ?? args.queryTag, args.omitBankText);
  return checkAndRead(answered, capture, args);
}
function checkAndRead(answered, capture, args) {
  const operationCheck = args.operation && args.checkBodyByOperation?.[args.operation];
  const checked = applyBodyChecks(answered, args.checkBody, operationCheck);
  return readResponseSession(checked, capture, args);
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeHeaders.ts
var FROZEN_EMPTY_HEADERS = Object.freeze({});
var FROZEN_EMPTY_OPTS = Object.freeze({ extraHeaders: FROZEN_EMPTY_HEADERS });
var NO_ACCOUNT = Object.freeze({});
function noAccount() {
  return NO_ACCOUNT;
}
function resolveHeaders(ctx, callOf, extra) {
  if (!extra) return FROZEN_EMPTY_HEADERS;
  if (typeof extra !== "function") return extra;
  const call = callOf();
  return extra(ctx, call);
}
function headerOpts(ctx, callOf, extra) {
  const headers = resolveHeaders(ctx, callOf, extra);
  if (Object.keys(headers).length === 0) return FROZEN_EMPTY_OPTS;
  return { extraHeaders: headers };
}
function accountlessOpts(ctx, extra) {
  return headerOpts(ctx, noAccount, extra);
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeUrlTags.ts
function resolveCustomerUrlTag(d) {
  const spec = d.shape.customer.urlTag;
  if (spec === void 0) return false;
  if (typeof spec === "function") return spec(d.ctx);
  return spec;
}
function resolveSecondaryUrlTag(d) {
  const spec = d.shape.customer.secondaryUrlTag;
  if (spec === void 0) return false;
  if (typeof spec === "function") return spec(d.ctx);
  return spec;
}
function resolveBalanceUrlTag(a) {
  const spec = a.shape.balance.urlTag;
  if (spec === void 0) return false;
  if (typeof spec === "function") return spec(a.acct);
  return spec;
}
function resolveTxnsUrlTag(a, cursor) {
  const spec = a.shape.transactions.urlTag;
  if (spec === void 0) return false;
  if (typeof spec === "function") return spec(a.acct, cursor, a.ctx);
  return spec;
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeDispatchArgs.ts
function accountCall(a) {
  const idOf = a.shape.callAccountIdOf ?? a.shape.accountNumberOf;
  return { accountId: idOf(a.acct) };
}
function withLazyRedaction(opts, valuesOf2) {
  return Object.defineProperty({ ...opts }, "redactUrlValues", {
    configurable: true,
    enumerable: true,
    get: valuesOf2
  });
}
function accountOpts(a, extra) {
  const opts = headerOpts(a.ctx, () => accountCall(a), extra);
  return withLazyRedaction(opts, () => {
    const { accountId: accountId2 } = accountCall(a);
    return accountId2 === void 0 ? [] : [accountId2];
  });
}
function callHead(d, queryTag) {
  return { bus: d.bus, ctx: d.ctx, queryTag };
}
function stepTail(step, urlTag) {
  const method = step.method ?? "POST";
  const bodyTemplate = step.bodyTemplate ?? false;
  return { method, bodyTemplate, urlTag };
}
function pickShapeLevel(shape, operation) {
  const { secrets, checkBody, checkBodyByOperation, bodyDigest, responseSession } = shape;
  const checks = { checkBody, checkBodyByOperation, operation, omitBankText: shape.omitBankText };
  const signer = shape.signer ?? false;
  return { signer, secrets, ...checks, bodyDigest, responseSession };
}
function assembleDispatch(d, operation, call) {
  return { ...call, ...pickShapeLevel(d.shape, operation) };
}
var BOOTSTRAP_CALL = "bootstrap";
function bootstrapCall(d, step) {
  const call = step.name ?? BOOTSTRAP_CALL;
  const opts = accountlessOpts(d.ctx, step.extraHeaders);
  const vars = step.buildVars(d.ctx);
  return { ...callHead(d, "customer"), call, vars, opts, ...stepTail(step, step.urlTag) };
}
function buildBootstrapDispatchArgs(d, step) {
  const call = bootstrapCall(d, step);
  return assembleDispatch(d, "bootstrap", call);
}
function buildSecondaryOpts(d) {
  return accountlessOpts(d.ctx, d.shape.customer.extraHeaders);
}
function customerCall(d) {
  const cust = d.shape.customer;
  const urlTag = resolveCustomerUrlTag(d);
  const opts = accountlessOpts(d.ctx, cust.extraHeaders);
  const vars = cust.buildVars(d.ctx);
  return { ...callHead(d, "customer"), vars, opts, ...stepTail(cust, urlTag) };
}
function buildCustomerDispatchArgs(d) {
  const call = customerCall(d);
  return assembleDispatch(d, "customer", call);
}
function balanceCall(a) {
  const bal = a.shape.balance;
  const urlTag = resolveBalanceUrlTag(a);
  const vars = bal.buildVars(a.acct, a.ctx);
  const opts = accountOpts(a, bal.extraHeaders);
  return { ...callHead(a, "balance"), vars, opts, ...stepTail(bal, urlTag) };
}
function buildBalanceDispatchArgs(a) {
  const call = balanceCall(a);
  return assembleDispatch(a, "balance", call);
}
function txnsCall(a, cursor) {
  const t = a.shape.transactions;
  const urlTag = resolveTxnsUrlTag(a, cursor);
  const vars = t.buildVars(a.acct, cursor, a.ctx);
  const opts = accountOpts(a, t.extraHeaders);
  return { ...callHead(a, "transactions"), vars, opts, ...stepTail(t, urlTag) };
}
function buildTxnsDispatchArgs(a, cursor) {
  const call = txnsCall(a, cursor);
  return assembleDispatch(a, "txns", call);
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeExclusions.ts
var ACCOUNTS_FILTERED_LOG = "api-direct-scrape.accounts.filtered";
var EXCLUSION_REPORT_FAILED = "api-direct-scrape.accounts.filtered.failed";
function logExclusion(d, counts) {
  d.ctx.logger.info({ message: ACCOUNTS_FILTERED_LOG, ...counts });
  return counts.excluded;
}
function warnReportFailed(d, reason) {
  try {
    d.ctx.logger.warn({ message: EXCLUSION_REPORT_FAILED, reason });
  } catch {
  }
  return 0;
}
function countProblem(discovered, selected) {
  const isUsable = Number.isInteger(discovered);
  const got = String(discovered);
  const kept = String(selected);
  if (!isUsable) return `discovered is not a whole number: ${got}`;
  if (discovered < selected) return `discovered ${got} < selected ${kept}`;
  return "";
}
function logDelta(d, discovered, selected) {
  const counts = { discovered, selected, excluded: discovered - selected };
  if (counts.excluded === 0) return 0;
  return logExclusion(d, counts);
}
function discover(count, args) {
  try {
    return count(args);
  } catch (error) {
    return failureReason("countDiscovered threw", error);
  }
}
function failureReason(prefix, error) {
  return `${prefix} ${toError(error).name}`;
}
function reportChecked(d, args, selected) {
  const count = d.shape.customer.countDiscovered;
  if (count === void 0) return 0;
  const discovered = discover(count, args);
  return reportCount(d, discovered, selected);
}
function reportCount(d, discovered, selected) {
  if (typeof discovered === "string") return warnReportFailed(d, discovered);
  return validDelta(d, discovered, selected);
}
function validDelta(d, discovered, selected) {
  const problem = countProblem(discovered, selected);
  if (problem) return warnReportFailed(d, problem);
  return logDelta(d, discovered, selected);
}
function reportExcludedProducts(d, args, selected) {
  return containReport(d, () => reportChecked(d, args, selected));
}
function containReport(d, produce) {
  try {
    return produce();
  } catch (error) {
    return failedReport(d, error);
  }
}
function failedReport(d, error) {
  const reason = failureReason("exclusion report failed:", error);
  return warnReportFailed(d, reason);
}

// src/Scrapers/Pipeline/Mediator/Scrape/BfsFieldSearch/TxnSignature.ts
var MIN_TXN_SCORE = 2;
var TXN_SIGNATURE_FIELDS = new Set(
  [
    ...ScrapeFieldMappings_default.date,
    ...ScrapeFieldMappings_default.amount,
    ...ScrapeFieldMappings_default.debitAmount,
    ...ScrapeFieldMappings_default.creditAmount,
    ...ScrapeFieldMappings_default.description,
    ...ScrapeFieldMappings_default.identifier
  ].map((f) => f.toLowerCase())
);
function scoreTxnSignature(item) {
  if (!isSearchableObject(item)) return 0;
  const keys = Object.keys(item).map((k) => k.toLowerCase());
  return keys.filter((k) => TXN_SIGNATURE_FIELDS.has(k)).length;
}

// src/Scrapers/Pipeline/Mediator/Scrape/FieldHunt/TxnHunt.ts
var MAX_HUNT_DEPTH = 20;
function pushNonTxnObjects(objects, depth, stack) {
  const children2 = objects.map((o) => ({ val: o, depth: depth + 1 }));
  stack.push(...children2);
  return true;
}
function commitTxnArray(args) {
  args.collected.push(args.objects);
  return true;
}
function processHuntArray(args) {
  const { objects, depth, stack } = args;
  if (objects.length === 0) return false;
  const score = scoreTxnSignature(objects[0]);
  if (score >= MIN_TXN_SCORE) return commitTxnArray(args);
  pushNonTxnObjects(objects, depth, stack);
  return false;
}
function buildHuntChildren(record, depth) {
  return Object.values(record).filter((v) => typeof v === "object" && v !== null).map((v) => ({ val: v, depth: depth + 1 }));
}
function processHuntObject(record, depth, stack) {
  const children2 = buildHuntChildren(record, depth);
  stack.push(...children2);
  return true;
}
function processArrayEntry(args) {
  const { val, depth, collected, stack } = args;
  const objects = val.filter((v) => typeof v === "object" && v !== null);
  return processHuntArray({ objects, depth, collected, stack });
}
function dispatchHuntArray(entry, collected, stack) {
  const val = entry.val;
  return processArrayEntry({ val, depth: entry.depth, collected, stack });
}
function dispatchHuntValue(entry, collected, stack) {
  const { val, depth } = entry;
  if (Array.isArray(val)) return dispatchHuntArray(entry, collected, stack);
  if (typeof val !== "object" || val === null) return false;
  return processHuntObject(val, depth, stack);
}
function processHuntEntry(entry, collected, stack) {
  if (entry.depth > MAX_HUNT_DEPTH) return false;
  return dispatchHuntValue(entry, collected, stack);
}
function popAndProcess(stack, collected) {
  const entry = stack.pop();
  if (entry === void 0) return false;
  processHuntEntry(entry, collected, stack);
  return true;
}
function drainHuntStack(stack, collected) {
  while (stack.length > 0) {
    popAndProcess(stack, collected);
  }
  return collected;
}
function huntTransactionGroups(responseBody) {
  const stack = [{ val: responseBody, depth: 0 }];
  return drainHuntStack(stack, []);
}

// src/Scrapers/Pipeline/Mediator/Scrape/CoverageAudit/CoverageAudit.ts
var LOG29 = getDebug(import.meta.url);
var OWNS_EVERY_ROW = () => true;
function mappedKey(raw, isCardIssuer) {
  const txn = TxnMapper_default(raw, isCardIssuer);
  if (txn === false) return false;
  return `${txn.date}|${String(txn.chargedAmount)}|${txn.description}`;
}
function countsOf(rows, isCardIssuer) {
  return tallyBy(rows, (row) => mappedKey(row, isCardIssuer));
}
function huntedCounts(body, isCounted, isCardIssuer) {
  const groups = huntTransactionGroups(body);
  const owned = groups.map((group) => group.filter(isCounted));
  const perContainer = owned.map((g) => countsOf(g, isCardIssuer));
  return maxMerge(perContainer);
}
function countedRowOf(args) {
  const ownsRow = args.ownsRow ?? OWNS_EVERY_ROW;
  const isTxnRow = args.isTxnRow;
  if (!isTxnRow) return ownsRow;
  return (row) => isTxnRow(row) && ownsRow(row);
}
function totalOf(counts) {
  const values = [...counts.values()];
  return values.reduce((sum, count) => sum + count, 0);
}
function unreadCount(hunted, extracted) {
  const shortfalls = [...hunted].map(([key, count]) => count - (extracted.get(key) ?? 0));
  return shortfalls.reduce((sum, short) => sum + Math.max(0, short), 0);
}
function isUnaudited(hunted, returned) {
  return hunted === 0 && returned > 0;
}
function coverageMessage(label, result) {
  const detail = `extracted=${String(result.extracted)} hunted=${String(result.hunted)}`;
  if (result.unaudited)
    return `coverage ${label}: UNAUDITED \u2014 no comparable hunted rows (${detail})`;
  if (result.unread === 0) return `coverage ${label}: complete (${detail})`;
  return `coverage ${label}: INCOMPLETE \u2014 unread=${String(result.unread)} (${detail})`;
}
function reportCoverage(label, result) {
  const message = coverageMessage(label, result);
  const isReconciled = result.unread === 0 && !result.unaudited;
  if (isReconciled) LOG29.debug({ message });
  else LOG29.warn({ message });
  return result;
}
function auditCoverage(args) {
  const extracted = countsOf(args.extracted, args.isCardIssuer);
  const isCounted = countedRowOf(args);
  const { body, isCardIssuer } = args;
  const hunted = huntedCounts(body, isCounted, isCardIssuer);
  const totals = { extracted: totalOf(extracted), hunted: totalOf(hunted) };
  const unread = unreadCount(hunted, extracted);
  const isBlind = isUnaudited(totals.hunted, args.extracted.length);
  return reportCoverage(args.label, { ...totals, unread, unaudited: isBlind });
}

// src/Scrapers/Pipeline/Mediator/Scrape/CoverageAudit/DeclaredRows.ts
var LOG30 = getDebug(import.meta.url);
function atPath(node, path5) {
  const parts = path5.split(".");
  return parts.reduce((acc, part) => acc?.[part], node);
}
function asRows(node) {
  return Array.isArray(node) ? node : [];
}
function countOf(node) {
  const isCount = typeof node === "number" && Number.isInteger(node) && node >= 0;
  return isCount ? node : false;
}
function gapOf2(group, spec) {
  const declaredNode = atPath(group, spec.count);
  const declared = countOf(declaredNode);
  if (declared === false) return false;
  const rows = asRows(group[spec.rows]);
  return declared - rows.length;
}
function scanOf(body, spec) {
  const node = atPath(body, spec.groups);
  if (!Array.isArray(node)) return { gaps: [], unavailable: true };
  const candidates = node.map((group) => gapOf2(group, spec));
  const gaps = candidates.filter((gap) => gap !== false);
  return { gaps, unavailable: gaps.length !== candidates.length };
}
function declaredMessage(label, result) {
  const detail = `checked=${String(result.checked)}`;
  if (result.shortfall > 0) {
    return `declared ${label}: SHORTFALL \u2014 missing=${String(result.shortfall)} (${detail})`;
  }
  if (result.unavailable) return `declared ${label}: UNAVAILABLE (${detail})`;
  return `declared ${label}: complete (${detail})`;
}
function reportDeclared(label, result) {
  const message = declaredMessage(label, result);
  const isComplete = result.shortfall === 0 && !result.unavailable;
  if (isComplete) LOG30.debug({ message });
  else LOG30.warn({ message });
  return result;
}
function resultOf(scans) {
  const gaps = scans.flatMap((scan) => scan.gaps);
  const missing = gaps.filter((gap) => gap > 0);
  const shortfall = missing.reduce((sum, gap) => sum + gap, 0);
  const isUnavailable = scans.some((scan) => scan.unavailable);
  return { checked: gaps.length, shortfall, unavailable: isUnavailable };
}
function auditDeclaredRows(args) {
  const isEnabled = args.specs.length > 0;
  if (!isEnabled) return { checked: 0, shortfall: 0, unavailable: false };
  const scans = args.specs.map((spec) => scanOf(args.body, spec));
  const result = resultOf(scans);
  return reportDeclared(args.label, result);
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapePageAudit.ts
function ownsRowFor(a) {
  const declared = a.shape.transactions.auditOwnsRow;
  if (!declared) return OWNS_EVERY_ROW;
  return (row) => declared(row, a.acct);
}
function auditPageCoverage(a, body, items) {
  const result = huntPage(a, body, items);
  a.ledger.noteWhen("extractionShortfall", result.unread > 0);
  a.ledger.noteWhen("extractionAuditUnavailable", result.unaudited);
  return result;
}
function huntPage(a, body, items) {
  const probe = coverageProbe(a);
  return auditCoverage({ body, extracted: items, ...probe });
}
function coverageProbe(a) {
  const label = `${a.ctx.companyId}/txns`;
  const isCardIssuer = a.shape.isCardIssuer;
  const ownsRow = ownsRowFor(a);
  const isTxnRow = a.shape.transactions.auditIsTxnRow;
  return { label, isCardIssuer, ownsRow, isTxnRow };
}
function auditPageDeclared(a, body) {
  const specs = a.shape.transactions.declaredRowSpecs ?? [];
  const label = `${a.ctx.companyId}/txns`;
  const result = auditDeclaredRows({ body, specs, label });
  a.ledger.noteWhen("declaredRowShortfall", result.shortfall > 0);
  a.ledger.noteWhen("declaredRowAuditUnavailable", result.unavailable);
  return true;
}
function auditPage(a, body, items) {
  auditPageCoverage(a, body, items);
  return auditPageDeclared(a, body);
}
var ApiDirectScrapePageAudit_default = auditPage;

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeSteps.ts
var EMPTY_BODY = Object.freeze({});
async function fetchSecondaryBody(d) {
  const tag = resolveSecondaryUrlTag(d);
  if (tag === false) return succeed(EMPTY_BODY);
  const opts = buildSecondaryOpts(d);
  const response = await d.bus.apiGet(tag, opts);
  return checkSecondaryBody(d, response);
}
function checkSecondaryBody(d, response) {
  const answered = omitBankResponseText(response, "customer", d.shape.omitBankText);
  const selected = d.shape.checkBodyByOperation?.["customer-secondary"];
  return applyBodyChecks(answered, d.shape.checkBody, selected);
}
function runExtract(d, body, secondaryBody) {
  const args = { body, secondaryBody, sessionContext: d.bus.getSessionContext() };
  const extracted = guardShape("extractAccounts", () => d.shape.customer.extractAccounts(args));
  return reportExtracted(d, args, extracted);
}
function reportExtracted(d, args, extracted) {
  if (!isOk(extracted)) return extracted;
  reportExcludedProducts(d, args, extracted.value.length);
  return extracted;
}
async function extractAccts(d, body) {
  const secondary = await fetchSecondaryBody(d);
  if (!isOk(secondary)) return secondary;
  return runExtract(d, body, secondary.value);
}
async function fetchAccounts(d) {
  if (d.shape.customer.skipFetch === true) return extractAccts(d, EMPTY_BODY);
  const dispatchArgs = buildCustomerDispatchArgs(d);
  const resp = await dispatchStep(dispatchArgs);
  if (!isOk(resp)) return resp;
  return extractAccts(d, resp.value);
}
function extractAudited(a, body, cursor) {
  const guarded = guardedPage(a, body, cursor);
  if (!isOk(guarded)) return guarded;
  ApiDirectScrapePageAudit_default(a, body, guarded.value.items);
  return guarded;
}
function guardedPage(a, body, cursor) {
  const args = { body, cursor, acct: a.acct, ctx: a.ctx, ledger: a.ledger };
  return guardShape("transactions.extractPage", () => a.shape.transactions.extractPage(args));
}
async function runPageFetch(a, cursor) {
  const dispatchArgs = buildTxnsDispatchArgs(a, cursor);
  const resp = await dispatchStep(dispatchArgs);
  if (!isOk(resp)) return resp;
  return extractAudited(a, resp.value, cursor);
}
function buildPageFetcher(a) {
  return (cursor) => runPageFetch(a, cursor);
}
function neverStop() {
  return succeed(false);
}
function buildStop(d) {
  const stop2 = d.shape.transactions.stop;
  if (!stop2) return neverStop;
  return (acc) => guardShape("transactions.stop", () => stop2(acc, d.ctx));
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeWalkRounds.ts
function labelOf(a) {
  return `${a.ctx.companyId}/txns`;
}
function buildMerge(a) {
  if (a.shape.transactions.pagesMayOverlap !== true) return concatPages;
  const label = labelOf(a);
  return buildOverlapMerge(label);
}
async function fetchOnce(a) {
  const fetchPage = buildPageFetcher(a);
  const stop2 = buildStop(a);
  const merge = buildMerge(a);
  return fetchPaginated({ fetchPage, stop: stop2, merge });
}
function startIsReadable(start) {
  const time = start.getTime();
  return Number.isFinite(time);
}
function unreadableStartWalk() {
  return succeed({ items: [], termination: "predicateStop" });
}
function fetchInitial(a) {
  if (!startIsReadable(a.ctx.options.startDate)) {
    const walk2 = unreadableStartWalk();
    return Promise.resolve(walk2);
  }
  return fetchOnce(a);
}
function validateRequestPlan(a) {
  if (!startIsReadable(a.ctx.options.startDate)) return succeed(void 0);
  const validate2 = a.shape.transactions.validatePlan;
  if (!validate2) return succeed(void 0);
  return guardShapeProcedure("transactions.validatePlan", () => validate2(a.ctx));
}
function extendedState(a, state, page) {
  const fresh = dropOverlap({ collected: state.rows, incoming: page.items, label: labelOf(a) });
  const rows = [...state.rows, ...fresh.kept];
  const termination = worseTermination(state.termination, page.termination);
  return succeed({ rows, end: state.end, attempt: state.attempt + 1, termination });
}
async function extend(a, state) {
  const more = await fetchOnce({ ...a, ctx: { ...a.ctx, windowEnd: state.end } });
  if (!isOk(more)) return more;
  return extendedState(a, state, more.value);
}
function renderStart(start) {
  return startIsReadable(start) ? start.toISOString() : "invalid-date";
}
function planFor(a, state) {
  const label = labelOf(a);
  const requestedStart = renderStart(a.ctx.options.startDate);
  const coverage = assessWindowCoverage({ requestedStart, rows: state.rows, label });
  const spent = { attempt: state.attempt, previousEnd: state.end };
  const stance = a.shape.transactions.windowNarrowing;
  const plan = planBackfill({ stance, coverage, label, ...spent });
  return { requestedStart, coverage, plan };
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeBackfill.ts
function stopAt(a, state, window) {
  const isBackfillExhausted = noteWalkEnd(a, state, window.stop);
  const termination = state.termination;
  return { rows: state.rows, isBackfillExhausted, termination, window };
}
function noteWalkEnd(a, state, stop2) {
  const isLossy = isLossyTermination(state.termination);
  a.ledger.noteWhen("paginationStoppedEarly", isLossy);
  return state.attempt > 0 && stop2 !== "covered";
}
async function walk(a, state) {
  const round = planFor(a, state);
  const plan = round.plan;
  if (plan.shouldAsk) return askAgain(a, state, plan.nextEnd);
  const { requestedStart, coverage } = round;
  const collected = stopAt(a, state, { requestedStart, coverage, stop: plan.stop });
  return succeed(collected);
}
async function askAgain(a, state, end) {
  const next = await extend(a, { ...state, end });
  return isOk(next) ? walk(a, next.value) : next;
}
async function collectAccountRows(a) {
  const validation = validateRequestPlan(a);
  if (!isOk(validation)) return validation;
  const first = await fetchInitial(a);
  if (!isOk(first)) return first;
  const state = seedWalk(a, first.value);
  return walk(a, state);
}
function seedWalk(a, first) {
  const end = a.ctx.windowEnd;
  return { rows: first.items, end, attempt: 0, termination: first.termination };
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeAccountTxns.ts
function mapTxns(raws, isCardIssuer) {
  const widened = raws;
  const mapped = widened.map((raw) => TxnMapper_default(raw, isCardIssuer));
  return mapped.filter((t) => t !== false);
}
function mapAndReport(a, raws, label) {
  const mapped = mapTxns(raws, a.shape.isCardIssuer);
  const rejects = MapRejects_default({ extracted: raws.length, mapped: mapped.length, label });
  a.ledger.noteWhen("mappingRejectedRows", rejects.rejected > 0);
  return mapped;
}
function refineTxns(a, raws) {
  const label = `${a.ctx.companyId}/txns`;
  const mapped = mapAndReport(a, raws, label);
  const keyFields = a.shape.transactions.dedupKeyFields ?? [];
  const unique = TxnDedup_default({ txns: mapped, keyFields, label });
  // [family-budget patch 2/2] Max: an installment's row carries the purchase date, which can be
  // before the window; src/engine/maxMap.js dates installments and filters the window itself
  if (a.ctx.companyId === "max") return unique.kept;
  return StartWindow_default({ txns: unique.kept, startDate: a.ctx.options.startDate, label }).kept;
}
function accountTxnsOf(a, got) {
  const txns = refineTxns(a, got.rows);
  const caveats = a.ledger.caveats();
  const windowCoverage = classifyWindowCoverage({ ...got.window, caveats });
  const outcome = { backfillExhausted: got.isBackfillExhausted, observedCaveats: caveats };
  return { txns, windowCoverage, ...outcome };
}
async function fetchAccountTxns(a) {
  const collected = await collectAccountRows(a);
  if (!isOk(collected)) return collected;
  const txns = accountTxnsOf(a, collected.value);
  return succeed(txns);
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeBalance.ts
var EMPTY_BALANCE_BODY = Object.freeze({});
function absenceDeclared(a, body) {
  const declaredAbsent = a.shape.balance.isAbsent;
  if (!declaredAbsent) return succeed(false);
  return guardShape("balance.isAbsent", () => declaredAbsent(body, a.acct));
}
function readBalance(a, body) {
  const absent = absenceDeclared(a, body);
  if (!isOk(absent)) return absent;
  if (absent.value) return succeed({ degraded: true });
  return extractedBalance(a, body);
}
function extractedBalance(a, body) {
  const extracted = guardShape("balance.extract", () => a.shape.balance.extract(body, a.acct));
  if (!isOk(extracted)) return extracted;
  return succeed({ value: extracted.value, degraded: false });
}
function balanceFallback(fb, authRejected) {
  const value = fb === BALANCE_UNKNOWN ? {} : { value: fb };
  return authRejected ? { ...value, degraded: true, authRejected } : { ...value, degraded: true };
}
async function dispatchBalance(a) {
  if (a.shape.balance.skipFetch === true) return succeed(EMPTY_BALANCE_BODY);
  const dispatchArgs = buildBalanceDispatchArgs(a);
  return dispatchStep(dispatchArgs);
}
async function fetchBalance(a) {
  const resp = await dispatchBalance(a);
  if (isOk(resp)) return readBalance(a, resp.value);
  return failedBalance(a, resp);
}
function failedBalance(a, resp) {
  const fb = a.shape.balance.fallbackOnFail;
  if (fb === void 0 || isTerminalFailure(resp)) return resp;
  const isAuthRejected = ApiMediator_authReject_default(resp);
  const degraded = balanceFallback(fb, isAuthRejected);
  return succeed(degraded);
}
var ApiDirectScrapeBalance_default = fetchBalance;

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeAccountWalk.ts
function balanceField(outcome) {
  if (outcome.value === void 0) return {};
  return { balance: outcome.value };
}
function heldAccount(accountNumber, bal, txns) {
  const { windowCoverage } = txns;
  const held = { txns: [...txns.txns], windowCoverage };
  return { accountNumber, ...balanceField(bal), ...held };
}
function outcomeOf(bal, txns) {
  const isDegraded = bal.degraded;
  const isAuthRejected = bal.authRejected === true;
  const isBackfillExhausted = txns.backfillExhausted;
  const observedCaveats = txns.observedCaveats;
  const facts = { degraded: isDegraded, backfillExhausted: isBackfillExhausted };
  return { ...facts, authRejected: isAuthRejected, observedCaveats };
}
function accountResult(a, bal, txns) {
  const accountNumber = a.shape.accountNumberOf(a.acct);
  const account = heldAccount(accountNumber, bal, txns);
  return { account, ...outcomeOf(bal, txns) };
}
async function fetchOneAccount(a) {
  const bal = await ApiDirectScrapeBalance_default(a);
  if (!isOk(bal)) return bal;
  const txns = await fetchAccountTxns(a);
  if (!isOk(txns)) return txns;
  const result = accountResult(a, bal.value, txns.value);
  return succeed(result);
}
function withAccountCtx(d, acct) {
  return { ...d, acct, ledger: makeEvidenceLedger() };
}
async function appendAccount(prev, ctx) {
  const acc = await prev;
  if (!isOk(acc)) return acc;
  const one = await fetchOneAccount(ctx);
  if (!isOk(one)) return one;
  return succeed([...acc.value, one.value]);
}
function emptyAcc() {
  const results = [];
  const acc = succeed(results);
  return Promise.resolve(acc);
}
function extendAcc(d, acct, prev) {
  const ctx = withAccountCtx(d, acct);
  return appendAccount(prev, ctx);
}
function iterateAccounts(d, accounts) {
  const seed = emptyAcc();
  return accounts.reduce((prev, acct) => extendAcc(d, acct, prev), seed);
}

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeBootstrap.ts
var MERGE_REFUSED_MSG = "bootstrap patch was rejected by the mediator session-context \u2014 the material the following requests sign with was never stored";
function applyBootstrapPatch(d, step, body) {
  const patch = guardedPatch(d, step, body);
  if (!isOk(patch)) return patch;
  return storeBootstrapPatch(d.bus, patch.value);
}
function guardedPatch(d, step, body) {
  return guardShapeProcedure(
    "bootstrap.extractPatch",
    () => step.extractPatch({ body, ctx: d.ctx })
  );
}
function storeBootstrapPatch(bus, patch) {
  const wasStored = ApiDirectScrapeSessionMerge_default(bus, patch);
  if (!wasStored) return fail("GENERIC" /* Generic */, MERGE_REFUSED_MSG);
  return succeed(void 0);
}
function isStepList(spec) {
  return Array.isArray(spec);
}
function toStepList(spec) {
  if (spec === void 0) return [];
  if (isStepList(spec)) return spec;
  return [spec];
}
async function runOneStep2(d, step) {
  const args = buildBootstrapDispatchArgs(d, step);
  const resp = await dispatchStep(args);
  if (!isOk(resp)) return resp;
  return applyBootstrapPatch(d, step, resp.value);
}
async function runBootstrap(d) {
  const steps = toStepList(d.shape.bootstrap);
  const none2 = succeed(void 0);
  const seed = Promise.resolve(none2);
  return steps.reduce((prev, step) => afterStep(prev, d, step), seed);
}
async function afterStep(prev, d, step) {
  const done = await prev;
  if (!isOk(done)) return done;
  return runOneStep2(d, step);
}
var ApiDirectScrapeBootstrap_default = runBootstrap;

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapeActions.ts
function summarizeScrape(results) {
  const flags = scrapeFlags(results);
  const observedCaveats = results.flatMap((r) => r.observedCaveats);
  return { accounts: results.map((r) => r.account), ...flags, observedCaveats };
}
function scrapeFlags(results) {
  const isBalanceDegraded = results.some((r) => r.degraded);
  const isBackfillExhausted = results.some((r) => r.backfillExhausted);
  const isAuthRejected = results.some((r) => r.authRejected);
  const flags = { balanceDegraded: isBalanceDegraded, backfillExhausted: isBackfillExhausted };
  return { ...flags, authRejected: isAuthRejected };
}
async function preparedAccounts(d) {
  const primed = await ApiDirectScrapeBootstrap_default(d);
  if (!isOk(primed)) return primed;
  return fetchAccounts(d);
}
function scrapedResult(ctx, results) {
  const scrape = summarizeScrape(results);
  const withScrape = { ...ctx, scrape: some(scrape) };
  return succeed(withScrape);
}
async function runScrape(d) {
  const accts = await preparedAccounts(d);
  if (!isOk(accts)) return accts;
  const scraped = await iterateAccounts(d, accts.value);
  if (!isOk(scraped)) return scraped;
  return scrapedResult(d.ctx, scraped.value);
}
function isScrapeSuspicious(first) {
  if (!isOk(first)) return ApiMediator_authReject_default(first);
  const { scrape } = first.value;
  return isSome(scrape) && scrape.value.authRejected === true;
}
function isSessionRejected(first) {
  if (isOk(first)) return false;
  return ApiMediator_authReject_default(first);
}
function shouldRecoverSession(first, bus) {
  if (isRunAborted() || isTerminalFailure(first)) return false;
  if (bus.recoversWholeScrape()) return isSessionRejected(first);
  return isScrapeSuspicious(first) && bus.wasSessionWarm();
}
async function runScrapeWithRecovery(d) {
  const first = await runScrape(d);
  if (!shouldRecoverSession(first, d.bus)) return first;
  const recovered = await d.bus.recoverSession();
  if (isOk(recovered)) return runScrape(d);
  return preferTerminalFailure(recovered, first);
}
function buildGenericApiDirectScrape(shape) {
  return async (ctx) => {
    const busProc = ApiMediatorAccessor_default(ctx, shape.stepName);
    if (!isOk(busProc)) return busProc;
    return runScrapeWithRecovery({ shape, bus: busProc.value, ctx });
  };
}
var ApiDirectScrapeActions_default = buildGenericApiDirectScrape;

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ZeroAccountsGuard.ts
var ZERO_ACCOUNTS_MSG = "Hard-model scrape resolved zero accounts \u2014 a logged-in customer always has at least one. Check, in order: the response status and envelope (a bank error body or a non-200), session validity, a required request header that may have been rejected, and the accounts parser (a schema change can yield zero without any error).";
function zeroAccountsGuard(summary) {
  if (summary.accountCount === 0) return fail("GENERIC" /* Generic */, ZERO_ACCOUNTS_MSG);
  return succeed(void 0);
}
function withZeroAccountsFloor(shapeGuard) {
  if (shapeGuard === void 0) return zeroAccountsGuard;
  return function guardWithFloor(summary) {
    const floor = zeroAccountsGuard(summary);
    if (!isOk(floor)) return floor;
    return shapeGuard(summary);
  };
}
var ZeroAccountsGuard_default = withZeroAccountsFloor;

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ApiDirectScrapePhase.ts
var ApiDirectScrapePhase = class extends BasePhase_default {
  name = "api-direct-scrape";
  _scrapeFn;
  _resultGuard;
  /**
   * Create the phase bound to a bank's shape literal.
   * @param scrapeFn - Bound scrape function from the API-direct scrape driver.
   * @param resultGuard - Optional fail-closed guard run in POST.
   */
  constructor(scrapeFn, resultGuard) {
    super();
    this._scrapeFn = scrapeFn;
    this._resultGuard = resultGuard;
  }
  /** @inheritdoc */
  async action(_ctx, input) {
    return this._scrapeFn(input);
  }
  /**
   * POST stage — emit the forensic-audit summary so the per-account
   * txn-count line lands in `pipeline.log` for every api-direct
   * scrape, then run the shape's optional fail-closed {@link ResultGuardFn}.
   * Observability + guard only: no state mutation. When the shape
   * supplies no guard the stage always succeeds; when it does, a
   * degraded/empty scrape is converted into a loud typed failure
   * (e.g. PayBox zero-txns from a degraded warm session) instead of
   * a silent empty result. Required because `pipeline.log` is the
   * primary post-run debug surface; without this line, root-causing
   * bank issues forces a re-run of the live E2E (SMS OTP, minutes of
   * wall time).
   * @param _ctx - Unused incoming context.
   * @param input - Pipeline context after the scrape action.
   * @returns Input unchanged on success, or the guard's typed failure.
   */
  post(_ctx, input) {
    input.logger.debug({ phase: this.name, message: "api-direct-scrape.post" });
    if (input.scrape.has) ForensicAuditAction_default(input);
    const outcome = runResultGuard(input, this._resultGuard);
    return Promise.resolve(outcome);
  }
  /**
   * FINAL stage — emit `ctx.balanceResolution` directly from the
   * per-account balances the bank's IApiDirectScrapeShape already
   * populated on `scrape.accounts[i].balance`. PipelineResult reads
   * the single balanceResolution source.
   *
   * @param _ctx - Unused incoming context.
   * @param input - Pipeline context after .post.
   * @returns Input + balanceResolution committed.
   */
  final(_ctx, input) {
    input.logger.debug({ phase: this.name, message: "api-direct-scrape.final" });
    const next = emitBalanceResolutionFromScrape(input);
    return Promise.resolve(next);
  }
};
function runResultGuard(input, guard) {
  if (guard === void 0 || !input.scrape.has) return succeed(input);
  const summary = summarizeScrapeForGuard(input.scrape.value);
  const verdict = guard(summary);
  if (!isOk(verdict)) return verdict;
  return succeed(input);
}
function summarizeScrapeForGuard(scrape) {
  const accountCount = scrape.accounts.length;
  const totalTxns = scrape.accounts.reduce((n, a) => n + a.txns.length, 0);
  const hasDegraded = scrape.balanceDegraded ?? false;
  const observed = scrape.observedCaveats;
  const evidence = observed === void 0 ? {} : { observedCaveats: observed };
  return { accountCount, totalTxns, balanceDegraded: hasDegraded, ...evidence };
}
function emitBalanceResolutionFromScrape(input) {
  if (!input.scrape.has) return succeed(input);
  const balanceResolution = buildBalanceMapFromScrape(input.scrape.value);
  const next = { ...input, balanceResolution: some(balanceResolution) };
  return succeed(next);
}
function buildBalanceMapFromScrape(scrape) {
  const out = /* @__PURE__ */ new Map();
  for (const acc of scrape.accounts) commitIfKnownBalance(out, acc);
  return out;
}
function commitIfKnownBalance(out, acc) {
  if (typeof acc.balance !== "number") return false;
  out.set(acc.accountNumber, acc.balance);
  return true;
}
function buildApiDirectScrapePhase(shape) {
  const fn = ApiDirectScrapeActions_default(shape);
  const guard = ZeroAccountsGuard_default(shape.resultGuard);
  return Reflect.construct(ApiDirectScrapePhase, [fn, guard]);
}

// src/Scrapers/Pipeline/Core/Builder/PipelineAssembly.ts
function makeLogin(state) {
  if (state.apiDirectConfig === false) return false;
  return ApiDirectCallPhase_default(state.apiDirectConfig);
}
function makeScrape(state) {
  if (state.apiDirectScrape === false) return false;
  return buildApiDirectScrapePhase(state.apiDirectScrape);
}
var PHASE_CHAIN = [makeLogin, makeScrape];
function assemblePhases(state) {
  const slots = PHASE_CHAIN.map((slot) => slot(state));
  return slots.filter((phase) => phase !== false);
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigMassad.ts
var MASSAD_BRAND = {
  origin: "https://online.bankmassad.co.il",
  portalId: "MASADPRTAL",
  aid: "rest_app_046",
  bankNum: "046",
  provider: "massad-web"
};
var MASSAD_API_DIRECT_CALL = buildFibiApiDirectCall(MASSAD_BRAND);
var MASSAD_TRANSPORT = buildFibiTransport(MASSAD_BRAND);

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigOtsarHahayal.ts
var OTSAR_HAHAYAL_BRAND = {
  origin: "https://online.bankotsar.co.il",
  portalId: "OTSARPRTAL",
  aid: "rest_app_014",
  bankNum: "014",
  provider: "otsar-hahayal-web"
};
var OTSAR_HAHAYAL_API_DIRECT_CALL = buildFibiApiDirectCall(OTSAR_HAHAYAL_BRAND);
var OTSAR_HAHAYAL_TRANSPORT = buildFibiTransport(OTSAR_HAHAYAL_BRAND);

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigPagi.ts
var PAGI_BRAND = {
  origin: "https://online.pagi.co.il",
  portalId: "PAGIPORTAL",
  aid: "rest_app_052",
  bankNum: "052",
  provider: "pagi-web"
};
var PAGI_API_DIRECT_CALL = buildFibiApiDirectCall(PAGI_BRAND);
var PAGI_TRANSPORT = buildFibiTransport(PAGI_BRAND);

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigLeumiBootstrap.ts
var ORIGIN = "https://hb2.bankleumi.co.il";
var GATE = "/staticcontent/gate-keeper/";
var SDK = `${GATE}js/transmit/8.1/xmsdk.js`;
var PAGE_LIMIT = 2097152;
var SDK_LIMIT = 1048576;
var SDK_SHA256 = "eed80083c330d781f00e36e2793ae5704314b8aa4519c098511970b3507906bf";
var ENTRY_REF = "carry.entryUrl";
var CLIENT_PROFILE = {
  "accept-language": "he-IL",
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:152.0) Gecko/20100101 Firefox/152.0"
};
var LEUMI_BOOTSTRAP_PATHS = {
  "auth.prime": `${ORIGIN}/H/Login.html`,
  "auth.landing": `${ORIGIN}${GATE}`,
  "auth.service": `${ORIGIN}${SDK}`,
  "auth.logout": `${ORIGIN}/vdesk/hangup.php3`
};
var ENTRY_RULES = [
  { origin: ORIGIN, paths: [GATE, `${GATE}he/`], query: { sysNum: "23", langNum: "1" } },
  { origin: ORIGIN, paths: [GATE, `${GATE}en/`], query: { sysNum: "23", langNum: "2" } }
];
var GATE_RULES = [
  { origin: ORIGIN, paths: [`${GATE}he/`], query: { sysNum: "23", langNum: "1" } },
  { origin: ORIGIN, paths: [`${GATE}en/`], query: { sysNum: "23", langNum: "2" } }
];
var SDK_RULES = [{ origin: ORIGIN, paths: [SDK] }];
var HANGUP_RULES = [{ origin: ORIGIN, paths: ["/vdesk/hangup.php3"] }];
var HTML = {
  response: "text",
  maxTextChars: PAGE_LIMIT,
  mediaType: "text/html",
  responseIntegrity: { maxBytes: PAGE_LIMIT }
};
var PAGE_HEADERS = PipelineBankConfigLiteralHeaders_default({ accept: "text/html", ...CLIENT_PROFILE });
var ENTRY = {
  name: "prime",
  urlTag: "auth.prime",
  method: "GET",
  extractsToCarry: {},
  headers: PAGE_HEADERS,
  setCookies: { i18next: "config.secrets.language" },
  redirect: { maxHops: 3, allow: ENTRY_RULES },
  finalUrlInto: "entryUrl",
  deriveCarry: [
    {
      into: "rawTrackingCode",
      parts: [ENTRY_REF],
      op: { kind: "url-query", key: "trackingCode", rejectBlank: true }
    },
    {
      into: "trackingCode",
      parts: ["carry.rawTrackingCode"],
      op: {
        kind: "format",
        rules: [{ pattern: String.raw`^[^\x00-\x1f\x7f]{1,512}$`, prefix: "" }]
      }
    },
    { into: "sysNum", parts: [ENTRY_REF], op: { kind: "url-query", key: "sysNum" } },
    { into: "langNum", parts: [ENTRY_REF], op: { kind: "url-query", key: "langNum" } },
    {
      into: "gatekeeperUrl",
      parts: [ENTRY_REF],
      op: {
        kind: "url-path-map",
        key: "langNum",
        paths: { "1": `${GATE}he/`, "2": `${GATE}en/` },
        source: ENTRY_RULES,
        url: GATE_RULES
      }
    }
  ],
  ...HTML
};
var GATEKEEPER = {
  name: "landing",
  urlTag: "auth.landing",
  method: "GET",
  urlFromCarry: "gatekeeperUrl",
  extractsToCarry: {},
  headers: PAGE_HEADERS,
  redirect: { maxHops: 3, allow: GATE_RULES },
  structuredCapture: { kind: "sdk-reference", into: "sdkUrl", url: SDK_RULES },
  ...HTML
};
var SDK_STEP = {
  name: "validate",
  urlTag: "auth.service",
  method: "GET",
  urlFromCarry: "sdkUrl",
  extractsToCarry: {},
  headers: PipelineBankConfigLiteralHeaders_default(CLIENT_PROFILE),
  response: "text",
  maxTextChars: SDK_LIMIT,
  responseIntegrity: { maxBytes: SDK_LIMIT, sha256: SDK_SHA256 }
};
var HANGUP = {
  name: "bootstrap",
  urlTag: "auth.logout",
  method: "GET",
  extractsToCarry: {},
  headers: PipelineBankConfigLiteralHeaders_default({ accept: "*/*", ...CLIENT_PROFILE }),
  redirect: { maxHops: 2, allow: HANGUP_RULES },
  response: "document"
};
var LEUMI_BOOTSTRAP_STEPS = [ENTRY, GATEKEEPER, SDK_STEP, HANGUP];

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigLeumiPortalPolicies.ts
var ORIGIN2 = "https://hb2.bankleumi.co.il";
var GATE2 = "/staticcontent/gate-keeper/";
var SSO = "/Ebanking/SSOLogin.aspx";
var SPA = "/eBanking/SO/SPA.aspx";
var PAGE_LIMIT2 = 2097152;
var LEUMI_PORTAL_PATHS = {
  "auth.identify": `${ORIGIN2}/authenticate`,
  "auth.logon": `${ORIGIN2}${SSO}`,
  "identity.sessionToken": `${ORIGIN2}${SPA}`
};
var ENTRY_RULES2 = [
  { origin: ORIGIN2, paths: [`${GATE2}he/`], query: { sysNum: "23", langNum: "1" } },
  { origin: ORIGIN2, paths: [`${GATE2}en/`], query: { sysNum: "23", langNum: "2" } }
];
var SSO_RULES = [{ origin: ORIGIN2, paths: [SSO] }];
var SPA_RULES = [{ origin: ORIGIN2, paths: [SPA] }];
var LEUMI_JWT_CAPTURE = {
  kind: "jwt-claims",
  from: "token",
  maxTokenChars: 32768,
  equals: {
    "/IdBlockObject/LeumiAuth/Uid": "creds.username",
    "/params/trackingCode": "carry.trackingCode",
    "/params/sysNum": "carry.sysNum",
    "/params/langNum": "carry.langNum"
  },
  captures: { issuedSite: { pointer: "/IdBlockObject/LeumiAuth/Site", maxChars: 2 } }
};
var LEUMI_SITE_GUARD = [
  {
    into: "site",
    parts: ["carry.issuedSite"],
    op: {
      kind: "format",
      rules: [
        { pattern: "01", prefix: "" },
        { pattern: "40", prefix: "" },
        { pattern: "70", prefix: "" }
      ]
    }
  }
];
var LEUMI_PORTAL_SEEDS = [
  { field: "messageId", bootstrap: { kind: "random-uuid" }, alwaysBootstrap: true },
  { field: "transactionId", bootstrap: { kind: "random-uuid" }, alwaysBootstrap: true }
];
var COMMON_HEADERS = {
  ...PipelineBankConfigLiteralHeaders_default({
    accept: "*/*",
    "sec-fetch-dest": "empty",
    "sec-fetch-mode": "cors",
    "sec-fetch-site": "same-origin",
    ...CLIENT_PROFILE
  }),
  referer: { $ref: "carry.gatekeeperUrl" }
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigLeumiPortalSso.ts
var SSO_STEP = {
  name: "logon",
  urlTag: "auth.logon",
  method: "GET",
  urlFromCarry: "ssoUrl",
  extractsToCarry: {},
  headers: {
    ...COMMON_HEADERS,
    ...PipelineBankConfigLiteralHeaders_default({ "content-type": "application/json", "x-aid": "webapp" }),
    authorization: { $ref: "carry.token" }
  },
  headerExtractsToCarry: {
    spaLanding: { header: "LandingPage" },
    portalSession: { header: "sessionID", fallback: "" },
    ssoError: { header: "SSOLoginError", fallback: "" }
  },
  extractRules: { ssoError: { oneOf: [""] } },
  deriveCarry: [
    {
      into: "spaUrl",
      parts: ["carry.spaLanding"],
      op: { kind: "url-compose", base: ORIGIN2, source: SPA_RULES, url: SPA_RULES }
    }
  ],
  response: "document",
  responseIntegrity: { maxBytes: PAGE_LIMIT2 }
};
var SPA_STEP = {
  name: "sessionToken",
  urlTag: "identity.sessionToken",
  method: "GET",
  urlFromCarry: "spaUrl",
  extractsToCarry: {},
  headers: {
    ...PipelineBankConfigLiteralHeaders_default({ accept: "text/html,application/xhtml+xml", ...CLIENT_PROFILE }),
    referer: { $ref: "carry.gatekeeperUrl" }
  },
  setCookies: {
    transmitToken: "carry.token",
    cochavSessionId: { ref: "carry.portalSession", optional: true }
  },
  response: "text",
  mediaType: "text/html",
  maxTextChars: PAGE_LIMIT2,
  responseIntegrity: { maxBytes: PAGE_LIMIT2 },
  structuredCapture: {
    kind: "script-json",
    into: "sessionToken",
    field: "SessionID",
    pattern: "^[a-fA-F0-9]{32}$",
    maxChars: 32
  }
};
var LEUMI_SSO_STEPS = [
  { ...SSO_STEP, runIf: { carry: "site", oneOf: ["01"] } },
  {
    ...SSO_STEP,
    runIf: { carry: "site", oneOf: ["40", "70"] },
    headers: {
      ...SSO_STEP.headers,
      "x-session-id": { $ref: "carry.jti" },
      "x-message-id": { $ref: "carry.messageId" },
      "x-transaction-id": { $ref: "carry.transactionId" },
      "x-uid": { $ref: "creds.username" },
      ...PipelineBankConfigLiteralHeaders_default({ pragma: "no-cache" })
    }
  },
  SPA_STEP
];
var PipelineBankConfigLeumiPortalSso_default = LEUMI_SSO_STEPS;

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigLeumiPortal.ts
var USER_REF = "creds.username";
var AUTHENTICATE2 = {
  name: "identify",
  urlTag: "auth.identify",
  encoding: "form-text-utf8",
  body: {
    shape: {
      password: { $ref: "carry.token" },
      authType: { $literal: "2" },
      uid: { $ref: USER_REF },
      trackingCode: { $ref: "carry.trackingCode" },
      Language: { $ref: "carry.langNum" },
      appId: { $literal: "webapp" }
    }
  },
  headers: {
    ...COMMON_HEADERS,
    ...PipelineBankConfigLiteralHeaders_default({ origin: ORIGIN2, pragma: "no-cache", "cache-control": "no-cache" }),
    "x-uid": { $ref: USER_REF }
  },
  mediaType: "text/html",
  extractsToCarry: { authenticateLanding: "/LandingPage" },
  deriveCarry: [
    {
      into: "ssoUrl",
      parts: ["carry.authenticateLanding", "carry.gatekeeperUrl", USER_REF],
      op: {
        kind: "url-compose",
        base: ORIGIN2,
        path: SSO,
        source: SSO_RULES,
        url: SSO_RULES,
        merge: {
          source: ENTRY_RULES2,
          requiredKeys: ["trackingCode", "sysNum", "langNum"],
          setKey: "userId"
        }
      }
    }
  ],
  responseIntegrity: { maxBytes: 262144 }
};
var SPECIAL_CAPTURE = {
  ...LEUMI_JWT_CAPTURE,
  captures: {
    ...LEUMI_JWT_CAPTURE.captures,
    jti: { pointer: "/jti", maxChars: 512, rejectBlank: true }
  }
};
var LEUMI_PORTAL_STEPS = [
  { ...AUTHENTICATE2, runIf: { carry: "site", oneOf: ["01"] } },
  {
    ...AUTHENTICATE2,
    runIf: { carry: "site", oneOf: ["40", "70"] },
    structuredCapture: SPECIAL_CAPTURE
  },
  ...PipelineBankConfigLeumiPortalSso_default
];

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigLeumiBodies.ts
var FLOW = {
  type: { $literal: "flow_id" },
  flow_id: { $ref: "carry.flowId" }
};
var UID2 = {
  type: { $literal: "uid" },
  uid: { $ref: "creds.username" }
};
var LEUMI_EXCHANGE_BODY = {
  shape: {
    headers: [
      FLOW,
      {
        type: { $literal: "key_exchange" },
        scheme: { $literal: 2 },
        y: { $ref: "carry.ecdhPublic" }
      }
    ],
    data: { r: { $literal: "Hello Encrypted World" } }
  }
};
var LEUMI_LOGIN_BODY = {
  shape: {
    headers: [FLOW, UID2],
    data: {
      policy_request_id: { $literal: "authenticate" },
      params: {
        trackingCode: { $ref: "carry.trackingCode" },
        customerAccountId: { $literal: "" },
        langNum: { $ref: "carry.langNum" },
        purpose: { $literal: "" },
        sysNum: { $ref: "carry.sysNum" }
      },
      collection_result: { $ref: "fingerprint" }
    }
  }
};
var LEUMI_PASSWORD_BODY = {
  shape: {
    headers: [FLOW, UID2],
    data: {
      action: { $literal: "authentication" },
      assert: { $literal: "authenticate" },
      assertion_id: { $ref: "carry.pwdAssertionId" },
      fch: { $ref: "carry.challenge" },
      data: { password: { $ref: "creds.password" } },
      method: { $literal: "password" }
    }
  }
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigLeumiClassify.ts
var METHOD2 = "/data/control_flow/0/methods/0";
var PENDING_PASSWORD = [
  { pointer: "/data/state", equals: "pending" },
  { pointer: "/data/control_flow", items: 1 },
  { pointer: "/data/control_flow/0/type", equals: "authentication" },
  { pointer: "/data/control_flow/0/methods", items: 1 },
  { pointer: `${METHOD2}/type`, equals: "password" }
];
var NOT_LOCKED2 = { pointer: `${METHOD2}/locked`, equals: false };
var NOT_EXPIRED2 = { pointer: `${METHOD2}/expired`, equals: false };
function nonblankChecks(pointer, maxChars) {
  const text = { maxChars };
  const blank = { ...text, pattern: String.raw`^\s+$` };
  return [
    { pointer, text },
    { pointer, text: blank, negate: true }
  ];
}
var SESSION_CHECKS = [
  "/headers/?type=session_id/session_id",
  "/headers/?type=device_id/device_id"
].flatMap((pointer) => nonblankChecks(pointer, 512));
var LEUMI_LOGIN_CLASSIFIER = {
  into: "loginBranch",
  cases: [
    {
      name: "password",
      when: [
        ...PENDING_PASSWORD,
        NOT_LOCKED2,
        NOT_EXPIRED2,
        ...SESSION_CHECKS,
        ...nonblankChecks("/data/challenge", 16384),
        ...nonblankChecks(`${METHOD2}/assertion_id`, 2048)
      ],
      captures: {
        challenge: { pointer: "/data/challenge", maxChars: 16384 },
        pwdAssertionId: { pointer: `${METHOD2}/assertion_id`, maxChars: 2048 }
      }
    },
    {
      name: "locked",
      when: [...PENDING_PASSWORD, { pointer: `${METHOD2}/locked`, equals: true }],
      fail: "ACCOUNT_BLOCKED" /* AccountBlocked */
    },
    {
      name: "expired",
      when: [...PENDING_PASSWORD, NOT_LOCKED2, { pointer: `${METHOD2}/expired`, equals: true }],
      fail: "CHANGE_PASSWORD" /* ChangePassword */
    }
  ]
};
var COMPLETED = [
  { pointer: "/data/state", equals: "completed" },
  { pointer: "/data/assertions_complete", equals: true },
  { pointer: "/data/token", text: { maxChars: 32768, pattern: String.raw`^[^\x00-\x20\x7f]+$` } }
];
var WEBSITE_STATUS = "/data/data/json_data/ts_status";
var LEUMI_PASSWORD_CLASSIFIER = {
  into: "authBranch",
  cases: [
    { name: "done", when: [...COMPLETED, { pointer: WEBSITE_STATUS, equals: 0 }] },
    {
      name: "reminder",
      when: [...COMPLETED, { pointer: WEBSITE_STATUS, equals: 5 }],
      fail: "CHANGE_PASSWORD" /* ChangePassword */
    }
  ]
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigLeumiTransmit.ts
var ORIGIN3 = "https://hb2.bankleumi.co.il";
var SERVICE = "https://sa.bankleumi.co.il/api/v2/auth";
var LEUMI_TRANSMIT_PATHS = {
  "auth.encryptionKey": `${SERVICE}/key_exchange`,
  "auth.login": `${SERVICE}/login`,
  "auth.assert": `${SERVICE}/assert`
};
var HEADERS = PipelineBankConfigLiteralHeaders_default({
  "content-type": "application/json",
  accept: "application/json",
  "x-ts-client-version": "8.1.9;[11]",
  authorization: "TSToken 495ebdd0-0393-4a17-a925-b8b5decd4fa6; tid=webapp_token",
  origin: ORIGIN3,
  referer: `${ORIGIN3}/`,
  ...CLIENT_PROFILE
});
var QUERY = { aid: { $literal: "webapp" }, locale: { $literal: "he-IL" } };
var SEALED2 = {
  kind: "ecdh-aes-cbc",
  mode: "sealed",
  keyRef: "carry.envelopeKey",
  sessionRef: "carry.envelopeSession"
};
var SESSION_RULE = {
  pattern: String.raw`^[^\x00-\x1f\x7f]+$`,
  maxChars: 512
};
var COMMON = {
  headers: HEADERS,
  mediaType: "application/json",
  responseIntegrity: { maxBytes: 262144 }
};
var LEUMI_TRANSMIT_SEEDS = [
  {
    field: "flowId",
    bootstrap: { kind: "random-hex", bytes: 32, isUpperCase: true },
    alwaysBootstrap: true
  }
];
var EXCHANGE = {
  ...COMMON,
  name: "encryptionKey",
  urlTag: "auth.encryptionKey",
  queryTemplate: QUERY,
  extractsToCarry: {},
  generate: [
    { kind: "ecdh-key", curve: "secp256k1", publicInto: "ecdhPublic", privateInto: "ecdhPrivate" }
  ],
  body: LEUMI_EXCHANGE_BODY,
  codec: {
    kind: "ecdh-aes-cbc",
    mode: "exchange",
    privateRef: "carry.ecdhPrivate",
    echoRef: "carry.ecdhPublic",
    keyInto: "envelopeKey",
    sessionInto: "envelopeSession"
  }
};
var LOGIN3 = {
  ...COMMON,
  name: "login",
  urlTag: "auth.login",
  queryTemplate: QUERY,
  body: LEUMI_LOGIN_BODY,
  codec: SEALED2,
  classify: LEUMI_LOGIN_CLASSIFIER,
  extractsToCarry: {
    sid: "/headers/?type=session_id/session_id",
    did: "/headers/?type=device_id/device_id"
  },
  extractRules: { sid: SESSION_RULE, did: SESSION_RULE }
};
var PASSWORD3 = {
  ...COMMON,
  name: "assertPassword",
  urlTag: "auth.assert",
  queryTemplate: {
    aid: { $literal: "webapp" },
    did: { $ref: "carry.did" },
    sid: { $ref: "carry.sid" },
    locale: { $literal: "he-IL" }
  },
  body: LEUMI_PASSWORD_BODY,
  codec: SEALED2,
  classify: LEUMI_PASSWORD_CLASSIFIER,
  failIfPresent: ["/data/assertion_error_code"],
  extractsToCarry: { token: "/data/token" },
  structuredCapture: LEUMI_JWT_CAPTURE,
  deriveCarry: LEUMI_SITE_GUARD
};
var LEUMI_TRANSMIT_STEPS = [EXCHANGE, LOGIN3, PASSWORD3];

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigLeumi.ts
var ORIGIN4 = "https://hb2.bankleumi.co.il";
var LEUMI_API_DIRECT_CALL = {
  flow: "sms-otp",
  envelope: {},
  authScheme: "none",
  omitBankText: true,
  requiredCreds: { username: "nonEmpty", password: "nonEmpty" },
  sessionCarry: ["sessionToken"],
  secrets: { language: "he" },
  fingerprint: PipelineBankConfigRuntimeFingerprint_default(ORIGIN4),
  seedCarryFromCreds: [...LEUMI_TRANSMIT_SEEDS, ...LEUMI_PORTAL_SEEDS],
  steps: [...LEUMI_BOOTSTRAP_STEPS, ...LEUMI_TRANSMIT_STEPS, ...LEUMI_PORTAL_STEPS]
};
var LEUMI_TRANSPORT = {
  identityBase: ORIGIN4,
  graphql: `${ORIGIN4}/`,
  paths: { ...LEUMI_BOOTSTRAP_PATHS, ...LEUMI_TRANSMIT_PATHS, ...LEUMI_PORTAL_PATHS },
  nativeFetch: true,
  isConnectRetryDisabled: true,
  sessionCookies: true,
  cookieDomains: ["bankleumi.co.il"],
  redirectPolicy: "reject",
  statusPolicy: { ...PipelineBankConfigHttpStatus_default, 429: "rate-limit" },
  omitBankText: true,
  mediaTypes: { json: "application/json" },
  strictUtf8: true,
  responseIntegrity: { maxBytes: 4194304 }
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigMaxConstants.ts
var MAX_ORIGIN = "https://www.max.co.il";
var MAX_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:135.0) Gecko/20100101 Firefox/135.0";
var MAX_STATIC_HEADERS = Object.freeze({
  accept: "application/json",
  "accept-language": "he-IL,he;q=0.9",
  origin: MAX_ORIGIN,
  referer: `${MAX_ORIGIN}/login`,
  "user-agent": MAX_USER_AGENT,
  urf: "",
  cav: ""
});

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigMax.ts
var MAX_CALL_HEADERS = { sid: { $ref: "carry.flowId" }, cid: { $ref: "uuid" } };
var PRIME_STEP2 = {
  name: "prime",
  urlTag: "auth.prime",
  method: "GET",
  headers: MAX_CALL_HEADERS,
  extractsToCarry: {}
};
var LOGIN_STEP = {
  name: "login",
  urlTag: "auth.login",
  body: {
    shape: {
      username: { $ref: "creds.username" },
      password: { $ref: "creds.password" },
      id: { $literal: null }
    }
  },
  headers: MAX_CALL_HEADERS,
  extractsToCarry: {},
  outcome: {
    codePointer: "/Result/LoginStatus",
    successCodes: ["0"],
    failureMap: {
      "1": "CHANGE_PASSWORD" /* ChangePassword */,
      "4": "INVALID_PASSWORD" /* InvalidPassword */
    },
    defaultFailure: "GENERIC" /* Generic */
  }
};
var MAX_API_DIRECT_CALL = {
  flow: "sms-otp",
  envelope: {},
  authScheme: "none",
  staticHeaders: MAX_STATIC_HEADERS,
  requiredCreds: { username: "nonEmpty", password: "nonEmpty" },
  steps: [PRIME_STEP2, LOGIN_STEP]
};
var MAX_TRANSPORT = {
  identityBase: `${MAX_ORIGIN}/`,
  // Max has no GraphQL; graphql mirrors identityBase to satisfy the type.
  graphql: `${MAX_ORIGIN}/`,
  paths: {
    "auth.prime": `${MAX_ORIGIN}/api/registered/clientcontext`,
    "auth.login": `${MAX_ORIGIN}/api/login/login`
  },
  // The web API answers a plain Node client; its session rides on cookies.
  nativeFetch: true,
  sessionCookies: true
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigMercantile.ts
var MERCANTILE_BRAND = {
  bankCode: "m",
  cssName: "merkantil",
  loginPath: "/login/?bank=m",
  shortUidPrefix: "00011",
  longUidPrefix: "0001"
};
var MERCANTILE_API_DIRECT_CALL = buildTelebankApiDirectCall(MERCANTILE_BRAND);
var MERCANTILE_TRANSPORT = buildTelebankTransport(MERCANTILE_BRAND);

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigMizrahiConstants.ts
var MIZRAHI_WEB = "https://www.mizrahi-tefahot.co.il";
var MIZRAHI_MTO = "https://mto.mizrahi-tefahot.co.il";
var MIZRAHI_LANDING_URL = `${MIZRAHI_MTO}/Online/Default.aspx?language=he-IL`;
var JSON_TYPE3 = "application/json";
var MIZRAHI_STATIC_HEADERS = Object.freeze({
  accept: JSON_TYPE3,
  "user-agent": "israeli-bank-scrapers"
});
var MIZRAHI_DOCUMENT_HEADERS = Object.freeze({
  accept: "text/html"
});
var MIZRAHI_WEB_POST_HEADERS = Object.freeze({
  origin: MIZRAHI_WEB,
  referer: `${MIZRAHI_WEB}/login/index.html`,
  "content-type": JSON_TYPE3
});
var MIZRAHI_MTO_POST_HEADERS = Object.freeze({
  origin: MIZRAHI_MTO,
  referer: MIZRAHI_LANDING_URL,
  "content-type": JSON_TYPE3
});

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigMizrahi.ts
var LANDING_PATHS = ["/Online/Default.aspx"];
var LOGON_BODY = { appId: "skyWeb", appVer: "", lang: "he-il", isPdf: false };
var DOCUMENT_HEADERS = PipelineBankConfigLiteralHeaders_default(MIZRAHI_DOCUMENT_HEADERS);
var WEB_POST_HEADERS = PipelineBankConfigLiteralHeaders_default(MIZRAHI_WEB_POST_HEADERS);
var MTO_POST_HEADERS = PipelineBankConfigLiteralHeaders_default(MIZRAHI_MTO_POST_HEADERS);
var BOOTSTRAP_STEP = {
  name: "bootstrap",
  urlTag: "auth.bootstrap",
  method: "GET",
  response: "document",
  headers: DOCUMENT_HEADERS,
  extractsToCarry: {}
};
var LOGIN_STEP2 = {
  name: "login",
  urlTag: "auth.login",
  body: {
    shape: { Username: { $ref: "creds.username" }, Password: { $ref: "creds.password" } }
  },
  headers: { ...WEB_POST_HEADERS, "x-xsrf-token": { $literal: "@cookie:XSRF-TOKEN" } },
  extractsToCarry: {},
  outcome: {
    codePointer: "/ReturnCode",
    successCodes: ["1"],
    failureMap: {
      "2": "INVALID_PASSWORD" /* InvalidPassword */,
      "4": "CHANGE_PASSWORD" /* ChangePassword */,
      "5": "ACCOUNT_BLOCKED" /* AccountBlocked */
    },
    defaultFailure: "GENERIC" /* Generic */
  }
};
var LANDING_STEP2 = {
  name: "landing",
  urlTag: "auth.landing",
  method: "GET",
  response: "document",
  headers: DOCUMENT_HEADERS,
  extractsToCarry: {},
  redirect: {
    maxHops: 3,
    allow: [
      { origin: MIZRAHI_MTO, paths: LANDING_PATHS, exactQuery: true },
      { origin: MIZRAHI_MTO, paths: LANDING_PATHS, query: { language: "he-IL" }, exactQuery: true }
    ]
  }
};
var LOGON_STEP2 = {
  name: "logon",
  urlTag: "auth.logon",
  body: { shape: { $literal: LOGON_BODY } },
  headers: MTO_POST_HEADERS,
  extractsToCarry: { xsrfToken: "/body/xsrfToken", accounts: "/body/user/Accounts" },
  headerExtractsToCarry: { skyserid: { header: "skyserid", fallback: "" } },
  deriveCarry: [
    { into: "mizrahiXsrf", parts: ["carry.xsrfToken", "carry.skyserid"], separator: "###3" }
  ]
};
var MIZRAHI_API_DIRECT_CALL = {
  flow: "sms-otp",
  envelope: {},
  authScheme: "none",
  omitBankText: true,
  staticHeaders: MIZRAHI_STATIC_HEADERS,
  requiredCreds: { username: "nonEmpty", password: "nonEmpty" },
  steps: [BOOTSTRAP_STEP, LOGIN_STEP2, LANDING_STEP2, LOGON_STEP2]
};
var MIZRAHI_TRANSPORT = {
  identityBase: `${MIZRAHI_WEB}/`,
  // Mizrahi has no GraphQL; graphql mirrors identityBase to satisfy the type.
  graphql: `${MIZRAHI_WEB}/`,
  paths: {
    "auth.bootstrap": `${MIZRAHI_WEB}/login/index.html`,
    "auth.login": `${MIZRAHI_WEB}/login/api/Login/LoginUser`,
    "auth.landing": MIZRAHI_LANDING_URL,
    "auth.logon": `${MIZRAHI_MTO}/Online/api/SkyBL/logon`
  },
  // One cookie jar spans both hosts; a cookie set for the parent domain
  // reaches each of them, a host-only cookie stays on its host.
  nativeFetch: true,
  sessionCookies: true,
  cookieDomains: ["mizrahi-tefahot.co.il"],
  redirectPolicy: "reject",
  statusPolicy: { 204: "empty" },
  omitBankText: MIZRAHI_API_DIRECT_CALL.omitBankText
};

// src/Scrapers/Pipeline/Strategy/Fetch/Mtls/OneZeroClientCertData.ts
var ONEZERO_CERT_B64 = `
LS0tLS1CRUdJTiBDRVJUSUZJQ0FURS0tLS0tCk1JSUVTekNDQXpPZ0F3SUJBZ0lVWW9iMXc4empZ
VC9jZFIxd3hsckJycUhOOFA0d0RRWUpLb1pJaHZjTkFRRUwKQlFBd2dhZ3hDekFKQmdOVkJBWVRB
bFZUTVJNd0VRWURWUVFJRXdwRFlXeHBabTl5Ym1saE1SWXdGQVlEVlFRSApFdzFUWVc0Z1JuSmhi
bU5wYzJOdk1Sa3dGd1lEVlFRS0V4QkRiRzkxWkdac1lYSmxMQ0JKYm1NdU1Sc3dHUVlEClZRUUxF
eEozZDNjdVkyeHZkV1JtYkdGeVpTNWpiMjB4TkRBeUJnTlZCQU1USzAxaGJtRm5aV1FnUTBFZ1l6
WTAKTW1NNU1qUmtObU0xTTJJeVkyUXdaVFF3TVRZeU0yVm1NemMwWlRnd0hoY05Nall4TURBMU1U
WXlOVEF3V2hjTgpNamN4TURBMU1UWXlOVEF3V2pCWU1Rc3dDUVlEVlFRR0V3SkpUREVSTUE4R0Ex
VUVDQk1JVkdWc0lFRjJhWFl4CkVUQVBCZ05WQkFjVENGUmxiQ0JCZG1sMk1SRXdEd1lEVlFRS0V3
aFBibVVnV21WeWJ6RVFNQTRHQTFVRUF4TUgKVDI1bFdtVnliekNDQVNJd0RRWUpLb1pJaHZjTkFR
RUJCUUFEZ2dFUEFEQ0NBUW9DZ2dFQkFNdXpZdkNobWtMRwpodjFFaGZZRVNyL1U3bjZodGJ0ZzdJ
b3NXaDJZUnl0LzdMN0ZnNElRUm5Nbjk1d3cxSzRHZ01RTWhSVUpmanA0ClBySGM1dUh4a05ITi9p
ekQ1M1ltUHgwTXpDVmRrcUFBclUvRUY4QUV3ZVB3cjRaYTZaR0QrcGZNNGYwNitJQ2QKV2ZkM3kv
bDJVY05GVmd5VFFwU0oxV3pYMWpkQ2lQc2k2LzY3dUJWaDhkcVdQdGdJZmVKTWNJM2pFcDdpMm8v
MQpUMFZYM1prSmpoTVMweGhKNS9YNHk2VVZEbVM1VFcxMlZCU1BNNjl2RzBIQU1xUmkzdWpXR0xI
eDZnemhGUGtECjNUU3J6T0lBeWNUaDh0ZWhaaGdKVDBqNm5GZmFsV2IxSVU3NzBtMTNrWUl5UVh5
d1pXcVR2Uk4vdUkwSnFLNG8KQ3ZMS3FZeWdBY3NDQXdFQUFhT0J1ekNCdURBVEJnTlZIU1VFRERB
S0JnZ3JCZ0VGQlFjREFqQU1CZ05WSFJNQgpBZjhFQWpBQU1CMEdBMVVkRGdRV0JCVFU5TytJK08r
V282bmgxczYyTkZFY3RCREJzakFmQmdOVkhTTUVHREFXCmdCUmIyYm0rUmJES2F4NTVhNlhVOE5F
c2o2Y3NaVEJUQmdOVkhSOEVUREJLTUVpZ1JxQkVoa0pvZEhSd09pOHYKWTNKc0xtTnNiM1ZrWm14
aGNtVXVZMjl0THprMU9XSmlNRGcxTFdGaFl6UXROR1ptTlMxaFkyVmlMV1EwTWpBeQpNbUUyTjJa
a1lTNWpjbXd3RFFZSktvWklodmNOQVFFTEJRQURnZ0VCQUI2aTlDZmhaSDU1aFZHNHlBZDdGM21o
CitaaEhBcVZEVkZBL0UxZmNBMHZMUmZJRUhzaGFQRVQvMExrN1Yxb1daWnhwazc2S1VpU3J5cFFJ
QVdjajZhSE0KSHl4VDBIdlU3c0VRUjV6eTRLQzRiamRQamc4S291RFhWbVd2RW9wTWVnZjFRaDk1
OGtJWHJSWWJzcEhxSjBzZAo4QVVicGx3OHFxMDJITDBSemEreUtpTzl2RTBYM244YmIvbjN5ZStv
MmV3Z0ZWcEpLWnFtYmVrYTZpenlmWmJXClhON01Vc0srQ1l2T1RQVHRyWEhDanpsRWtySDRIeDVK
MkxyR0ttZ3BVR1M2QjFxYVpTbDdWTmVudkc1WXJJU2sKYzZTbXZxRlViK3UyVDVtNWZqOUsvNjZM
SnVRVGpEakQxTnBOUHVDRS9kblVhd0lGRE5kdC83WVZVNmZIQWpnPQotLS0tLUVORCBDRVJUSUZJ
Q0FURS0tLS0tCgo=
`;
var ONEZERO_KEY_B64 = `
LS0tLS1CRUdJTiBSU0EgUFJJVkFURSBLRVktLS0tLQpNSUlFb3dJQkFBS0NBUUVBeTdOaThLR2FR
c2FHL1VTRjlnUkt2OVR1ZnFHMXUyRHNpaXhhSFpoSEszL3N2c1dECmdoQkdjeWYzbkREVXJnYUF4
QXlGRlFsK09uZytzZHptNGZHUTBjMytMTVBuZGlZL0hRek1KVjJTb0FDdFQ4UVgKd0FUQjQvQ3Zo
bHJwa1lQNmw4emgvVHI0Z0oxWjkzZkwrWFpSdzBWV0RKTkNsSW5WYk5mV04wS0kreUxyL3J1NApG
V0h4MnBZKzJBaDk0a3h3amVNU251TGFqL1ZQUlZmZG1RbU9FeExUR0VubjlmakxwUlVPWkxsTmJY
WlVGSTh6CnIyOGJRY0F5cEdMZTZOWVlzZkhxRE9FVStRUGROS3ZNNGdESnhPSHkxNkZtR0FsUFNQ
cWNWOXFWWnZVaFR2dlMKYlhlUmdqSkJmTEJsYXBPOUUzKzRqUW1vcmlnSzhzcXBqS0FCeXdJREFR
QUJBb0lCQUZLcmQzU01TV1JmV09xUgp0RUpmaEl5dEdLdW82bTNsREtxWkRHdWxZUURzOW9LSCsz
SytNekZLSDZveWdTWXRlblhXVk81d1AxdndjQlZVClB4bWtwYThZU0ZjWG5LanRKY0VlNy8wY0tF
VXFjU3dGdTlQUXVuWE5PUmN3YjBtQXhDTjJZYU1abXovclhGZGMKTlpxRkkvSzVnWTR4OTV2OEFu
T2RkeEZQUGZPWmd0N2JNL0VpdlpFMzgrUGNHMnJFaEF0WjNKR2psZlFiRWZKVwpCZTdsem8wUGdj
OGtoNGlSQjVhUmF1TE1wTmVteXZUdi9qcnRaUEFsM2lDQ3pzdHA0M3NKOFpJOEY3eTdyTzBhCkZI
ODdnVCt6RFNLeGJNellwbFl3U2tVNnlwanJwdHp2dnE4WjFlYzZhMmNJLzNTWVZvenF6YW5oRHpS
SCtIeUIKZ1NlazZGMENnWUVBL0c0VWlsalE2dWZqM1piZThNeUMvUnlYQllDV09VL3U4Vzc3a3Yz
UTJHSG9DazRiWlowTAp6UlF1SDRyb3BNMmlkZmVxUHRLMUYzS2FRSzZWM3FLeXBpYkRBYlExZTlx
UXJUYWNJcER3emJHYzkzcFUzYzNxCk5jekZVVGNYUFBnZEd4UG1BMkIzMmtlZWpYR3l1elB0WVJF
STFDNy8zcThiK2YvQWM3V3RGVWNDZ1lFQXpwVGgKNi9pRGk2RHB6S1dhaVRGcFJUNTM4bGkwK21G
WGFiNk1jOEQ2V3RwWTA1eVNEYjF3Uy9NbUcxNTRpbkFHSDVNcApYbjg1UkpER2g3MSswSVc3MFFO
dTl5ckc0cG8zM01xanh6SzZ0bVMwRWV4S3FrcTdyN1FkRXBoMm5leFdLQ0pHCm16QXAyODJWNS9t
UTJ0R1RSRk12Z3pZUVNQd2E0dFlkOEtBR0FWMENnWUFxak1lcmxsTUk5Yk9rTzNVeTg5WTAKb2ln
V3hsa01LaHdsMkVaUnZiVUJkR2R2clVEUy9RanJOYmFjbklhZ21RVUVpNDNIN3k2VldEMEdJQ2Vs
RXBtNApoaG9pNUdTTGp3a0tHWVZ5RWlwMUViWmF4T1VmU2tGcmRpdmdoNy9FQ0RLbnlNL2h5OVlJ
RmtCMHFUQ3VlNDlNCjZGa3Jvd3lBVmRZS2F3RGV3RVgvcXdLQmdEeFVLR0lrTWk1ZHNNbU45MEpu
aHFtdEk1UkhxWnFSUU5qbHg5aXEKRzdMYW55UTFUa1hxODllS1M2K2tlQ2xkcTd3ZTJ1NzQwbjJl
bGd2Z0lCKy9YbWtjeXBRdUR1VHdTcTRWRTUxQgp5RnNwcjVpb1crbTlaM0JaZGtBTy9GMEVQdWo3
a1lrU21MYlRKQnNadTk3YlkxbUp2WTloQTRKODlWRVhYS2ovCjRxRVZBb0dCQUswOU1XUW02Z3ZM
QkpiVnhSTEpnYW9EMDUxb2FIazQ2cmMyY2RtZUxKeDUrM3h5SWdIVW4yMmMKTElTMCtmZExtSEl0
c1puTDM4ME1KdGczeWRMSmRKVkprNjF0djRVR1FuVWdNSHlRZ3RMUTEvZEFwV2FNQnJINwphTjhj
Tlo4UnJCY1B5ZjIwa29Vb2xKbjJEQm11YkEycUdLTktsNXgyS1F4b0xYUStRbXhwCi0tLS0tRU5E
IFJTQSBQUklWQVRFIEtFWS0tLS0tCgo=
`;

// src/Scrapers/Pipeline/Strategy/Fetch/Mtls/OneZeroClientCert.ts
var LOG31 = getDebug(import.meta.url);
var PEM_MARKER = "-----BEGIN";
var CERT_ENV = "ONEZERO_MTLS_CERT";
var KEY_ENV = "ONEZERO_MTLS_KEY";
var PAIR_MSG = `mtls override incomplete: set both ${CERT_ENV} and ${KEY_ENV}, or neither`;
var EXPIRY_WARN_DAYS = 30;
var MS_PER_DAY = 864e5;
function decodeB64Pem(b64) {
  const compact = b64.replaceAll(/\s+/g, "");
  const buffer = Buffer.from(compact, "base64");
  return buffer.toString("utf8");
}
function looksLikePem(value) {
  return value.includes(PEM_MARKER);
}
function readFromPath(path5) {
  try {
    const pem = readFileSync(path5, "utf8");
    return succeed(pem);
  } catch (error) {
    const reason = toErrorMessage(error);
    return fail("GENERIC" /* Generic */, `mtls override read failed: ${reason}`);
  }
}
function resolveOverride(raw) {
  if (looksLikePem(raw)) return succeed(raw);
  return readFromPath(raw);
}
function hasOverride(value) {
  return value !== "";
}
function resolveOverridePart(value, envVar) {
  const resolved = resolveOverride(value);
  if (!isOk(resolved)) throw new ScraperError(resolved.errorMessage);
  if (looksLikePem(resolved.value)) return resolved.value;
  const detail = `mtls override is not PEM material (${envVar})`;
  throw new ScraperError(detail);
}
function assertPairMatches(bundle) {
  const isMatching = checkKeyPair(bundle);
  if (isMatching) return true;
  const detail = `mtls certificate and private key do not match (${CERT_ENV}/${KEY_ENV})`;
  throw new ScraperError(detail);
}
function checkKeyPair(bundle) {
  try {
    const x509 = new X509Certificate(bundle.cert);
    const keyObject = createPrivateKey(bundle.key);
    return x509.checkPrivateKey(keyObject);
  } catch {
    return false;
  }
}
function resolveFromOverrides(env) {
  const cert = resolveOverridePart(env.oneZeroMtlsCert, CERT_ENV);
  const key = resolveOverridePart(env.oneZeroMtlsKey, KEY_ENV);
  const bundle = { cert, key };
  assertPairMatches(bundle);
  return bundle;
}
function resolveBundledDefault() {
  const cert = decodeB64Pem(ONEZERO_CERT_B64);
  const key = decodeB64Pem(ONEZERO_KEY_B64);
  return { cert, key };
}
function certValidTo(cert) {
  try {
    const x509 = new X509Certificate(cert);
    const validTo = new Date(x509.validTo);
    return succeed(validTo);
  } catch (error) {
    const reason = toErrorMessage(error);
    return fail("GENERIC" /* Generic */, `mtls cert parse failed: ${reason}`);
  }
}
function daysUntil(date) {
  const deltaMs = date.getTime() - Date.now();
  return Math.floor(deltaMs / MS_PER_DAY);
}
var EXPIRED_MSG = "[mtls] OneZero client cert EXPIRED \u2014 rotate now";
var NEAR_EXPIRY_MSG = "[mtls] OneZero client cert near expiry \u2014 rotate soon";
function expiryMessage(days) {
  if (days > EXPIRY_WARN_DAYS) return "";
  if (days < 0) return EXPIRED_MSG;
  return NEAR_EXPIRY_MSG;
}
function emitExpiryWarning(days) {
  const message = expiryMessage(days);
  if (message === "") return false;
  LOG31.warn({ days, message });
  return true;
}
function logExpirySkipped() {
  LOG31.debug({ message: "[mtls] cert expiry check skipped (unparseable)" });
  return false;
}
function warnIfExpiring(cert) {
  const parsed = certValidTo(cert);
  if (!isOk(parsed)) return logExpirySkipped();
  const days = daysUntil(parsed.value);
  return emitExpiryWarning(days);
}
function hasCompleteOverride(env) {
  const isCertSet = hasOverride(env.oneZeroMtlsCert);
  const isKeySet = hasOverride(env.oneZeroMtlsKey);
  if (isCertSet === isKeySet) return isCertSet;
  throw new ScraperError(PAIR_MSG);
}
function resolveOneZeroClientCert(env = activeEnvironment()) {
  const isOverridden = hasCompleteOverride(env);
  const bundle = isOverridden ? resolveFromOverrides(env) : resolveBundledDefault();
  warnIfExpiring(bundle.cert);
  return bundle;
}

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigOneZeroTransport.ts
var ONEZERO_USER_AGENT = "ONEZEROIL/4.7.0(564) Lokalize/0 (Android 11 ; Pixel 3) MTLS";
var ONEZERO_TRANSPORT = {
  identityBase: "https://identity.tfd-bank.com/v1/",
  graphql: "https://mobile.tfd-bank.com/mobile-graph/graphql",
  paths: {
    "identity.deviceToken": "https://identity.tfd-bank.com/v1/devices/token",
    "identity.otpPrepare": "https://identity.tfd-bank.com/v1/otp/prepare",
    "identity.otpVerify": "https://identity.tfd-bank.com/v1/otp/verify",
    "identity.getIdToken": "https://identity.tfd-bank.com/v1/getIdToken",
    "identity.sessionToken": "https://identity.tfd-bank.com/v1/sessions/token"
  },
  graphqlHeaders: { "User-Agent": ONEZERO_USER_AGENT },
  requiresClientCert: true,
  staticClientCert: resolveOneZeroClientCert,
  tlsProfile: "android-11-okhttp",
  phoneNumberFormat: "international-plus"
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigPepperTransport.ts
var PEPPER_TRANSPORT = {
  identityBase: "https://sa.pepper.co.il/",
  graphql: "https://fe-sec.pepper.co.il/graphql",
  paths: {
    "auth.bind": "https://sa.pepper.co.il/api/v2/auth/bind",
    "auth.login": "https://sa.pepper.co.il/api/v2/auth/login",
    "auth.assert": "https://sa.pepper.co.il/api/v2/auth/assert",
    "auth.logout": "https://sa.pepper.co.il/api/v2/auth/logout"
  },
  // Public Transmit Security client ID (equivalent to User-Agent / public API key).
  // Extracted from com.pepper.ldb APK index.android.bundle and identical
  // across every Play Store install — not a user secret.
  staticAuth: "TSToken 7cf2d7a7-681d-450a-ab23-06e48d2b8fd6; tid=digital_client_token_token",
  // `fe-sec.pepper.co.il` sits behind an AWS WAF on CloudFront that
  // allow-lists the Android app's OkHttp client and blocks every other
  // client with a 403 HTML page BEFORE the request reaches the app.
  // Measured inside `docker/Dockerfile.ci-mirror` with User-Agent as the
  // only variable: absent / Chrome / iOS CFNetwork => 403 "Request
  // blocked."; `okhttp/4.12.0` => 401 UnauthorizedException (app answered,
  // WAF cleared). Applies to EVERY GraphQL call, including the post-auth
  // probe, so it is declared at transport level rather than in
  // PepperShape's per-call headers. Canary:
  // `Tests/Unit/Pipeline/Registry/Config/PipelineBankConfigPepperWaf.test.ts`.
  graphqlHeaders: { "user-agent": "okhttp/4.12.0" },
  nativeFetch: true,
  // Every Pepper call is a single hop: a connect timeout is then retried on a
  // fresh connection without resending a POST that already reached the server.
  redirectPolicy: "reject",
  phoneNumberFormat: "international-flat"
};
var PipelineBankConfigPepperTransport_default = PEPPER_TRANSPORT;

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigSeeder.ts
function seedOnePath(bankHint, key, url) {
  if (!url) return false;
  registerWkUrl(key, bankHint, url);
  return true;
}
function seedWkFromTransport(bankHint, transport) {
  registerWkUrl("identityBase", bankHint, transport.identityBase);
  registerWkUrl("graphql", bankHint, transport.graphql);
  for (const [key, url] of Object.entries(transport.paths)) seedOnePath(bankHint, key, url);
  return true;
}
function seedOneBank(registry, bankId) {
  const transport = registry[bankId]?.transport;
  if (!transport) return false;
  return seedWkFromTransport(bankId, transport);
}
function seedWkFromPipelineConfig(registry) {
  const bankIds = Object.values(CompanyTypes);
  for (const bankId of bankIds) seedOneBank(registry, bankId);
  return true;
}
var PipelineBankConfigSeeder_default = seedWkFromPipelineConfig;

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigVisaCalTransport.ts
var CAL_LOGIN_BASE = "https://api-cc.cal-online.co.il/";
var VISACAL_TRANSPORT = {
  identityBase: CAL_LOGIN_BASE,
  // CAL has no GraphQL; graphql mirrors identityBase to satisfy the type.
  graphql: CAL_LOGIN_BASE,
  paths: {
    "auth.login": `${CAL_LOGIN_BASE}Authentication/api/login/regularLogin`,
    "auth.resume": `${CAL_LOGIN_BASE}Authentication/api/login/bioLogin`
  },
  // CAL's mobile gateway answers a plain Node client: no challenge page or TLS pinning.
  nativeFetch: true
};
var PipelineBankConfigVisaCalTransport_default = VISACAL_TRANSPORT;

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigYahavConstants.ts
var YAHAV_NATIVE_ORIGIN = "https://mobile.yahav.co.il";
var YAHAV_NATIVE_UA = "BankApiInteroperabilityResearch/1.0";
var YAHAV_CLIENT_ID = "48bcd201-f567-48a1-9e59-1b05f566b0f5";
var YAHAV_SCOPE = "openid msso profile";
var YAHAV_ORGANIZATION = "Bank Yahav";
var YAHAV_DEVICE_NAME = "IsraeliBankScrapers";
var YAHAV_AUTH_PATHS = Object.freeze({
  initialize: "/connect/client/initialize",
  register: "/connect/device/register",
  token: "/auth/oauth/v2/token"
});
var YAHAV_APP_VER = "BaNCSDigitalApps.Android_1.0.0.BY.1.0.212";
var YAHAV_API_VER = "GDM_1.0.81";
var YAHAV_ENVELOPE_VER = "MessageEnvelope_1.0.0";
var YAHAV_BANCS_PATHS = Object.freeze({
  login: "/BaNCSDigitalApp/login",
  customer: "/BaNCSDigitalApp/customer",
  portfolio: "/BaNCSDigitalApp/portfolio",
  account: "/BaNCSDigitalApp/account"
});
var YAHAV_NATIVE_HEADERS = Object.freeze({
  "content-type": "application/json; charset=UTF-8",
  accept: "application/json",
  "user-agent": YAHAV_NATIVE_UA
});
var YAHAV_BODY_DIGEST = {
  header: "BD_IDENT_KEY",
  prefix: `${YAHAV_APP_VER}~${YAHAV_API_VER}~${YAHAV_ENVELOPE_VER}~`,
  hash: "sha256-hex",
  encode: "base64"
};
var YAHAV_CREDENTIAL = Object.freeze({
  objectId: "RetailUser",
  platformId: "Retail",
  applicationId: "Bancs"
});

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigYahavSteps.ts
var USER_PARTS = ["creds.num", { literal: "-" }, "creds.nationalID"];
var CERT_KEY_REF = "carry.certKeyPem";
var COLON = { literal: ":" };
var PRINTABLE = String.raw`^[\x20-\x7e]+$`;
var BASE64 = "^[A-Za-z0-9+/=]+$";
function joined(join4) {
  return { $join: join4 };
}
var DEVICE_ID = joined({ parts: ["carry.deviceId"], encode: "base64" });
var APP_HEADERS = PipelineBankConfigLiteralHeaders_default({ accept: "application/json", "user-agent": YAHAV_NATIVE_UA });
var REGISTER_HEADERS = {
  ...PipelineBankConfigLiteralHeaders_default({ accept: "*/*", "user-agent": YAHAV_NATIVE_UA, "cert-format": "pem" }),
  "enable-multi-device-login": joined({ parts: [{ literal: "false" }], encode: "base64" }),
  "device-id": DEVICE_ID,
  "device-name": joined({ parts: [{ literal: YAHAV_DEVICE_NAME }], encode: "base64" }),
  "create-session": { $literal: "true" },
  authorization: joined({
    parts: [...USER_PARTS, COLON, "creds.password"],
    encode: "base64",
    prefix: "Basic "
  }),
  "client-authorization": joined({
    parts: ["carry.clientId", COLON, "carry.clientSecret"],
    encode: "base64",
    prefix: "Basic "
  })
};
var CSR_SUBJECT = [
  { attr: "O", value: { $literal: YAHAV_ORGANIZATION } },
  { attr: "DC", value: { $literal: YAHAV_DEVICE_NAME } },
  { attr: "OU", value: { $ref: "carry.deviceId" } },
  { attr: "CN", value: joined({ parts: USER_PARTS }) }
];
var CLIENT_RULE = { type: "string", pattern: PRINTABLE, maxChars: 256 };
var PRIME_STEP3 = {
  name: "prime",
  urlTag: "auth.prime",
  encoding: "form-latin1",
  generate: [{ kind: "rsa-key", bits: 2048, spkiSha256HexInto: "deviceId" }],
  body: { shape: { client_id: { $literal: YAHAV_CLIENT_ID }, nonce: { $ref: "uuid" } } },
  headers: { ...APP_HEADERS, "device-id": DEVICE_ID },
  extractsToCarry: { clientId: "/client_id", clientSecret: "/client_secret" },
  extractRules: { clientId: CLIENT_RULE, clientSecret: CLIENT_RULE }
};
var REGISTER_STEP = {
  name: "register",
  urlTag: "auth.bind",
  encoding: "text",
  response: "text",
  generate: [
    { kind: "rsa-key", bits: 2048, keyInto: "certKeyPem" },
    { kind: "pkcs10-csr", keyRef: CERT_KEY_REF, subject: CSR_SUBJECT, into: "csr" }
  ],
  body: { shape: { text: { $ref: "carry.csr" } } },
  headers: REGISTER_HEADERS,
  extractsToCarry: { certPem: "/text" },
  headerExtractsToCarry: {
    deviceStatus: { header: "device-status" },
    mag: { header: "mag-identifier" }
  },
  extractRules: {
    certPem: { pemCertificate: { keyRef: CERT_KEY_REF } },
    deviceStatus: { oneOf: ["activated"] },
    mag: { pattern: BASE64, maxChars: 4096 }
  },
  httpFailureMap: { "401": "INVALID_PASSWORD" /* InvalidPassword */ }
};
var LOGON_STEP3 = {
  name: "logon",
  urlTag: "auth.logon",
  encoding: "form-latin1",
  clientCert: { key: CERT_KEY_REF, cert: "carry.certPem" },
  body: {
    shape: {
      username: joined({ parts: USER_PARTS }),
      password: { $ref: "creds.password" },
      client_id: { $ref: "carry.clientId" },
      client_secret: { $ref: "carry.clientSecret" },
      scope: { $literal: YAHAV_SCOPE },
      grant_type: { $literal: "password" }
    }
  },
  headers: { ...APP_HEADERS, "mag-identifier": { $ref: "carry.mag" } },
  extractsToCarry: { token: "/access_token", tokenType: "/token_type", expiresIn: "/expires_in" },
  extractRules: {
    token: { type: "string", pattern: PRINTABLE, maxChars: 32768 },
    tokenType: { type: "string", transform: "lower", oneOf: ["bearer"] },
    expiresIn: { type: "number", pattern: String.raw`^[1-9]\d{0,14}$` }
  }
};
var YAHAV_STEPS = [PRIME_STEP3, REGISTER_STEP, LOGON_STEP3];
var YAHAV_RESUME_STEP_INDEX = YAHAV_STEPS.indexOf(LOGON_STEP3);

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigYahav.ts
var YAHAV_API_DIRECT_CALL = {
  flow: "sms-otp",
  envelope: {},
  authScheme: "bearer",
  omitBankText: true,
  requiredCreds: { num: "latin1", nationalID: "digits", password: "latin1" },
  sessionCarry: ["mag"],
  cookieHandoff: "isolate",
  authRecovery: "whole-scrape",
  // The stored token is the device bundle, bound to the user. The token call
  // checks it; a refused bundle falls back to one cold login (SMS).
  warmStart: {
    kind: "carry-bundle",
    credsField: "otpLongTermToken",
    fromStepIndex: YAHAV_RESUME_STEP_INDEX,
    validation: "bank-call",
    provider: "yahav-native",
    accountFields: ["num", "nationalID"],
    slots: ["clientId", "clientSecret", "certKeyPem", "certPem", "mag"],
    maxTokenChars: MAX_ACCESS_TOKEN_CHARS,
    cookies: true,
    coldFallback: "auth-rejected"
  },
  steps: YAHAV_STEPS
};
var YAHAV_TRANSPORT = {
  identityBase: `${YAHAV_NATIVE_ORIGIN}/`,
  // Yahav has no GraphQL; graphql names the native origin to satisfy the type.
  graphql: `${YAHAV_NATIVE_ORIGIN}/`,
  paths: {
    "auth.prime": `${YAHAV_NATIVE_ORIGIN}${YAHAV_AUTH_PATHS.initialize}`,
    "auth.bind": `${YAHAV_NATIVE_ORIGIN}${YAHAV_AUTH_PATHS.register}`,
    "auth.logon": `${YAHAV_NATIVE_ORIGIN}${YAHAV_AUTH_PATHS.token}`
  },
  clientCert: { mode: "dynamic", origin: YAHAV_NATIVE_ORIGIN },
  sessionCookies: true,
  cookieDomains: ["yahav.co.il"]
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfig.ts
function defineApiDirectBank(base, transport) {
  return { urls: { base }, transport };
}
var PIPELINE_BANK_CONFIG = {
  ["beinleumi" /* Beinleumi */]: defineApiDirectBank("https://www.fibi.co.il", BEINLEUMI_TRANSPORT),
  ["leumi" /* Leumi */]: defineApiDirectBank("https://www.leumi.co.il", LEUMI_TRANSPORT),
  ["discount" /* Discount */]: defineApiDirectBank(
    "https://www.discountbank.co.il",
    DISCOUNT_TRANSPORT
  ),
  ["hapoalim" /* Hapoalim */]: defineApiDirectBank(
    "https://www.bankhapoalim.co.il",
    HAPOALIM_TRANSPORT
  ),
  ["massad" /* Massad */]: defineApiDirectBank("https://www.bankmassad.co.il", MASSAD_TRANSPORT),
  ["otsarHahayal" /* OtsarHahayal */]: defineApiDirectBank(
    "https://www.bankotsar.co.il",
    OTSAR_HAHAYAL_TRANSPORT
  ),
  ["pagi" /* Pagi */]: defineApiDirectBank("https://www.pagi.co.il", PAGI_TRANSPORT),
  ["yahav" /* Yahav */]: defineApiDirectBank("https://www.yahav.co.il", YAHAV_TRANSPORT),
  ["visaCal" /* VisaCal */]: defineApiDirectBank("https://www.cal-online.co.il/", PipelineBankConfigVisaCalTransport_default),
  ["amex" /* Amex */]: defineApiDirectBank("https://www.americanexpress.co.il", AMEX_TRANSPORT),
  ["max" /* Max */]: defineApiDirectBank("https://www.max.co.il", MAX_TRANSPORT),
  ["mercantile" /* Mercantile */]: defineApiDirectBank(
    "https://www.mercantile.co.il",
    MERCANTILE_TRANSPORT
  ),
  ["mizrahi" /* Mizrahi */]: defineApiDirectBank(
    "https://www.mizrahi-tefahot.co.il",
    MIZRAHI_TRANSPORT
  ),
  ["isracard" /* Isracard */]: defineApiDirectBank("https://www.isracard.co.il", ISRACARD_TRANSPORT),
  ["oneZero" /* OneZero */]: defineApiDirectBank("https://www.onezerobank.com", ONEZERO_TRANSPORT),
  ["payBox" /* PayBox */]: {
    urls: { base: "https://www.payboxapp.com/" },
    transport: {
      identityBase: "https://apipin.payboxapp.com/api/2.0/",
      // PayBox has no GraphQL — set graphql to identityBase to satisfy the
      // type contract (scrape goes through REST via urlTag, not apiQuery).
      graphql: "https://apipin.payboxapp.com/api/2.0/",
      paths: {
        "identity.phoneValidate": "https://apipin.payboxapp.com/api/2.0/phoneValidate",
        "identity.pinValidation": "https://apipin.payboxapp.com/api/2.0/pinValidation",
        "identity.loginBySms": "https://apipin.payboxapp.com/api/2.0/loginBySms",
        "data.sync": "https://apipin.payboxapp.com/api/2.0/sync",
        "data.getKey": "https://apipin.payboxapp.com/api/2.0/getKey",
        "data.getUserHistory": "https://apipin.payboxapp.com/api/2.0/getUserHistory",
        "data.virtualCardTranRequest": "https://apipin.payboxapp.com/api/2.0/virtualCardTranRequest"
      },
      phoneNumberFormat: "international-dash",
      // `apipin.payboxapp.com` is Cloudflare-fronted but serves the app's JSON
      // API to Node's own fetch without a challenge, so no captured client identity
      // is needed to reach it.
      nativeFetch: true,
      // Every PayBox call is a single hop: a connect timeout is then retried on
      // a fresh connection without resending a POST that already reached the server.
      redirectPolicy: "reject"
    }
  },
  ["pepper" /* Pepper */]: defineApiDirectBank("https://www.pepper.co.il", PipelineBankConfigPepperTransport_default)
};
function resolvePipelineBankConfig(companyId) {
  const config = PIPELINE_BANK_CONFIG[companyId];
  if (!config) return false;
  return config;
}
PipelineBankConfigSeeder_default(PIPELINE_BANK_CONFIG);

// src/Scrapers/Pipeline/Core/Builder/ApiDirectRuleInput.ts
var MAX_RULE_CHARS = 65536;
function resumeStepsOf(call) {
  const block = call.persistentAuth;
  if (block?.kind !== "bound-device") return [];
  return block.resumeSteps;
}
function allSteps(call) {
  const resume = resumeStepsOf(call);
  return [...call.steps, ...resume];
}
function anyStep(isBad) {
  return (input) => allSteps(input.call).some(isBad);
}
function isExtractSlot(step, slot) {
  const optional = step.optionalExtractsToCarry ?? {};
  const headers = step.headerExtractsToCarry ?? {};
  const slotMaps = [step.extractsToCarry, optional, headers];
  if (slotMaps.some((slotMap) => Object.hasOwn(slotMap, slot))) return true;
  return captureSlotsOf(step).includes(slot);
}
function isBodyPointer(pointer) {
  return pointer.startsWith("/") && pointer.length > 1;
}
function isBadCharCap(maxChars) {
  return !Number.isInteger(maxChars) || maxChars < 1 || maxChars > MAX_RULE_CHARS;
}
function classifiersOf(call) {
  const steps = allSteps(call);
  return steps.flatMap(
    (step) => step.classify === void 0 ? [] : [step.classify]
  );
}
function anyClassifier(isBad) {
  return anyStep((step) => step.classify !== void 0 && isBad(step.classify, step));
}
function answerChecksOf(classifier) {
  return classifier.cases.flatMap((answerCase) => answerCase.when);
}
function answerCapturesOf(classifier) {
  const maps = classifier.cases.map((answerCase) => answerCase.captures ?? {});
  return maps.flatMap((captures) => Object.entries(captures));
}
function hasCookieDomains(input) {
  return input.transport !== false && input.transport.cookieDomains !== void 0;
}

// src/Scrapers/Pipeline/Core/Builder/Transport/ApiDirectCookieRules.ts
var FIXED_REFS = /* @__PURE__ */ new Set([
  "fingerprint",
  "uuid",
  "now",
  "nowMs",
  "keypair.ec.publicKeyBase64",
  "keypair.rsa.publicKeyBase64"
]);
var REF_PREFIXES = ["carry.", "creds.", "config.", "cookie."];
var NONBLANK_REF_SUFFIX = /^\S+$/u;
function isRecord5(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isCookieRef(value) {
  if (typeof value !== "string") return false;
  if (FIXED_REFS.has(value)) return true;
  return REF_PREFIXES.some((prefix) => {
    const suffix = value.slice(prefix.length);
    return value.startsWith(prefix) && NONBLANK_REF_SUFFIX.test(suffix);
  });
}
function isCookieSource(value) {
  if (typeof value === "string") return isCookieRef(value);
  if (!isRecord5(value)) return false;
  if (Object.keys(value).length !== 2) return false;
  if (!Object.hasOwn(value, "ref") || !Object.hasOwn(value, "optional")) return false;
  return value.optional === true && isCookieRef(value.ref);
}
function hasBadCookieSource(input) {
  return allSteps(input.call).some((step) => {
    const sources = step.setCookies;
    if (sources === void 0) return false;
    return !isRecord5(sources) || !Object.values(sources).every(isCookieSource);
  });
}
var API_DIRECT_COOKIE_RULES = [
  {
    message: "steps.setCookies: each source must be a valid ref or optional ref",
    isBroken: hasBadCookieSource
  }
];

// src/Scrapers/Pipeline/Core/Builder/Transport/ApiDirectIntegrityRules.ts
function hasBadBankIntegrity(input) {
  if (input.transport === false || input.transport.responseIntegrity === void 0) return false;
  return !isResponseIntegrity(input.transport.responseIntegrity);
}
function hasBadStepIntegrity(input) {
  return allSteps(input.call).some(
    (step) => step.responseIntegrity !== void 0 && !isResponseIntegrity(step.responseIntegrity)
  );
}
var API_DIRECT_INTEGRITY_RULES = [
  { message: "transport.responseIntegrity: invalid policy", isBroken: hasBadBankIntegrity },
  { message: "steps.responseIntegrity: invalid policy", isBroken: hasBadStepIntegrity }
];
var ApiDirectIntegrityRules_default = API_DIRECT_INTEGRITY_RULES;

// src/Scrapers/Pipeline/Core/Builder/Transport/ApiDirectMediaRules.ts
var MEDIA_TYPE = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/;
var RESPONSE_KINDS = {
  json: true,
  document: true,
  text: true
};
function bankDefaultsOf(input) {
  if (input.transport === false) return {};
  return input.transport.mediaTypes ?? {};
}
function namedMediaTypes(input) {
  const steps = allSteps(input.call);
  const stepTypes = steps.flatMap(
    (step) => step.mediaType === void 0 ? [] : [step.mediaType]
  );
  const defaults = bankDefaultsOf(input);
  const bankTypes = Object.values(defaults);
  return [...stepTypes, ...bankTypes];
}
function hasBadMediaType(input) {
  const named = namedMediaTypes(input);
  return !named.every((mediaType) => MEDIA_TYPE.test(mediaType));
}
function hasUnknownKind(input) {
  const defaults = bankDefaultsOf(input);
  const kinds = Object.keys(defaults);
  return !kinds.every((kind) => Object.hasOwn(RESPONSE_KINDS, kind));
}
var API_DIRECT_MEDIA_RULES = [
  { message: "transport.mediaTypes: keys must be response kinds", isBroken: hasUnknownKind },
  { message: "mediaType: must be a lower-case type/subtype", isBroken: hasBadMediaType }
];
var ApiDirectMediaRules_default = API_DIRECT_MEDIA_RULES;

// src/Scrapers/Pipeline/Core/Builder/Transport/ApiDirectUtf8Rules.ts
function hasDeadUtf8Override(input) {
  if (input.transport !== false && input.transport.strictUtf8 === true) return false;
  const steps = allSteps(input.call);
  return steps.some((step) => step.strictUtf8 === false);
}
var API_DIRECT_UTF8_RULES = [
  {
    message: "steps.strictUtf8: false only overrides transport.strictUtf8",
    isBroken: hasDeadUtf8Override
  }
];
var ApiDirectUtf8Rules_default = API_DIRECT_UTF8_RULES;

// src/Scrapers/Pipeline/Core/Builder/Transport/ApiDirectNativeRules.ts
var NATIVE_TRANSPORT_FIELDS = [
  "redirectPolicy",
  "statusPolicy",
  "omitBankText",
  "mediaTypes",
  "strictUtf8",
  "responseIntegrity",
  "isConnectRetryDisabled"
];
var NODE_TLS_KEYS = ["clientCert", "tlsProfile", "requiresClientCert"];
var HEADER_NAME = /^[\w!#$%&'*+.^`|~-]+$/;
function isNativeOff(input) {
  return input.transport === false || input.transport.nativeFetch !== true;
}
function isNodeTls(transport) {
  const values = NODE_TLS_KEYS.map((key) => transport[key]);
  return values.some((value) => value !== void 0 && value !== false);
}
function isNodeOff(input) {
  if (input.transport === false) return true;
  return input.transport.nativeFetch !== true && !isNodeTls(input.transport);
}
var NATIVE_GATE = {
  isOff: isNativeOff,
  offText: "not allowed without transport.nativeFetch"
};
var NODE_GATE = {
  isOff: isNodeOff,
  offText: "not allowed without nativeFetch or node:https"
};
var STEP_FIELD_GATES = [
  ["response", NODE_GATE],
  ["documentMarker", NODE_GATE],
  ["mediaType", NODE_GATE],
  ["strictUtf8", NODE_GATE],
  ["responseIntegrity", NATIVE_GATE],
  ["redirect", NATIVE_GATE],
  ["headerExtractsToCarry", NODE_GATE],
  ["encoding", NODE_GATE]
];
var TRANSPORT_FIELD_GATES = [
  ["cookieDomains", NODE_GATE],
  ...NATIVE_TRANSPORT_FIELDS.map((field) => [
    field,
    NATIVE_GATE
  ])
];
function hasStepFieldOff(field, gate, input) {
  if (!gate.isOff(input)) return false;
  const steps = allSteps(input.call);
  return steps.some((step) => step[field] !== void 0);
}
function hasTransportFieldOff(field, gate, input) {
  if (input.transport === false || !gate.isOff(input)) return false;
  return input.transport[field] !== void 0;
}
function stepFieldRule(entry) {
  const [field, gate] = entry;
  const isBroken = hasStepFieldOff.bind(null, field, gate);
  return { message: `steps.${field}: ${gate.offText}`, isBroken };
}
function transportFieldRule(entry) {
  const [field, gate] = entry;
  const isBroken = hasTransportFieldOff.bind(null, field, gate);
  return { message: `transport.${field}: ${gate.offText}`, isBroken };
}
function isDomainJarWithoutSession(input) {
  if (input.transport === false) return false;
  return input.transport.cookieDomains !== void 0 && input.transport.sessionCookies !== true;
}
function isHeaderName(extract) {
  return HEADER_NAME.test(extract.header);
}
function hasBadHeaderName(input) {
  const steps = allSteps(input.call);
  const extracts = steps.flatMap((step) => Object.values(step.headerExtractsToCarry ?? {}));
  return !extracts.every(isHeaderName);
}
function isSetCookieWithoutDomainJar(input) {
  const isDomainJar = input.transport !== false && input.transport.cookieDomains !== void 0;
  if (isDomainJar) return false;
  return allSteps(input.call).some((step) => step.setCookies !== void 0);
}
function hasBadCookieName(input) {
  const steps = allSteps(input.call);
  const names = steps.flatMap((step) => Object.keys(step.setCookies ?? {}));
  return !names.every((name) => HEADER_NAME.test(name));
}
var STEP_FIELD_RULES = STEP_FIELD_GATES.map((entry) => stepFieldRule(entry));
var TRANSPORT_FIELD_RULES = TRANSPORT_FIELD_GATES.map(
  (entry) => transportFieldRule(entry)
);
var API_DIRECT_NATIVE_RULES = [
  ...STEP_FIELD_RULES,
  ...TRANSPORT_FIELD_RULES,
  {
    message: "transport.cookieDomains: not allowed without transport.sessionCookies",
    isBroken: isDomainJarWithoutSession
  },
  {
    message: "headerExtractsToCarry.header: must be an HTTP header name",
    isBroken: hasBadHeaderName
  },
  {
    message: "steps.setCookies: not allowed without transport.cookieDomains",
    isBroken: isSetCookieWithoutDomainJar
  },
  { message: "steps.setCookies: each name must be an HTTP token", isBroken: hasBadCookieName },
  ...API_DIRECT_COOKIE_RULES,
  ...ApiDirectMediaRules_default,
  ...ApiDirectUtf8Rules_default,
  ...ApiDirectIntegrityRules_default
];

// src/Scrapers/Pipeline/Core/Builder/FlatPattern.ts
var ESCAPE = /\\(?:u\{[\da-fA-F]+\}|u[\da-fA-F]{4}|x[\da-fA-F]{2}|c[A-Za-z]|[pP]\{[^}]+\}|.)/uy;
var CHARACTER_CLASS = /\[(?:\\.|[^\\\]])*\]/uy;
var LITERAL = /[^$()*+?[\\\]^{|}]/uy;
var QUANTIFIER = /(?:[*+?]|\{\d+(?:,\d*)?\})\??/uy;
var ATOM_BY_PREFIX = {
  "\\": ESCAPE,
  "[": CHARACTER_CLASS
};
var EXACT_COUNT = /^\{\d+\}\??$/u;
function isVariable(quantifier) {
  return quantifier !== "" && !EXACT_COUNT.test(quantifier);
}
function readAt2(matcher, pattern, index) {
  matcher.lastIndex = index;
  return matcher.exec(pattern)?.[0] ?? "";
}
function advance2(pattern, index) {
  const matcher = ATOM_BY_PREFIX[pattern[index]] ?? LITERAL;
  const atom = readAt2(matcher, pattern, index);
  if (atom === "") return -1;
  const quantifierStart = index + atom.length;
  const quantifier = readAt2(QUANTIFIER, pattern, quantifierStart);
  const next = quantifierStart + quantifier.length;
  if (isVariable(quantifier) && next !== pattern.length - 1) return -1;
  return next;
}
function isFlatPattern(pattern) {
  if (!pattern.startsWith("^") || !pattern.endsWith("$")) return false;
  let index = 1;
  const end = pattern.length - 1;
  while (index > 0 && index < end) index = advance2(pattern, index);
  return index === end;
}
function isCompilable(pattern) {
  try {
    const compiled2 = new RegExp(pattern, "u");
    return compiled2 instanceof RegExp;
  } catch {
    return false;
  }
}
function isBadRegex(pattern) {
  const isAnchored = pattern.startsWith("^") && pattern.endsWith("$");
  return !isAnchored || !isCompilable(pattern);
}

// src/Scrapers/Pipeline/Core/Builder/Captures/ApiDirectClassifyRules.ts
var CHECK_KINDS = ["absent", "equals", "oneOf", "items", "keys", "text"];
function hasEmptyCase(classifier) {
  const { cases } = classifier;
  return cases.length === 0 || cases.some((answerCase) => answerCase.when.length === 0);
}
function isNotOneKind(check) {
  const named = CHECK_KINDS.filter((kind) => check[kind] !== void 0);
  return named.length !== 1;
}
function isBadPointer(pointer) {
  const alternatives = typeof pointer === "string" ? [pointer] : pointer;
  return alternatives.length === 0 || !alternatives.every(isBodyPointer);
}
function capturesOf(classifier) {
  const entries = answerCapturesOf(classifier);
  return entries.map(([, capture]) => capture);
}
function hasBadPointer(classifier) {
  const checks = answerChecksOf(classifier).map((check) => check.pointer);
  const captures = capturesOf(classifier).map((capture) => capture.pointer);
  return [...checks, ...captures].some(isBadPointer);
}
function patternsOf(classifier) {
  const checks = answerChecksOf(classifier);
  return checks.flatMap(
    ({ text }) => text?.pattern === void 0 ? [] : [text.pattern]
  );
}
function capsOf(classifier) {
  const checks = answerChecksOf(classifier);
  const texts = checks.flatMap(({ text }) => text === void 0 ? [] : [text.maxChars]);
  const captures = capturesOf(classifier).map((capture) => capture.maxChars);
  return [...texts, ...captures];
}
function isBadRange(range) {
  const isSafe = Number.isSafeInteger(range.min) && Number.isSafeInteger(range.max);
  return !isSafe || range.min > range.max;
}
function isTwoModes(capture) {
  return capture.onlyKey !== void 0 && capture.integer !== void 0;
}
function hasBadIntegerRange(capture) {
  return capture.integer !== void 0 && isBadRange(capture.integer);
}
var API_DIRECT_CLASSIFY_RULES = [
  {
    message: "steps.classify: needs cases, each with a check",
    isBroken: anyClassifier(hasEmptyCase)
  },
  {
    message: "steps.classify: each check names exactly one kind",
    isBroken: anyClassifier((c) => answerChecksOf(c).some(isNotOneKind))
  },
  {
    message: "steps.classify: each pointer must be a JSON pointer",
    isBroken: anyClassifier(hasBadPointer)
  },
  {
    message: "steps.classify.text.pattern: must be an anchored regex",
    isBroken: anyClassifier((c) => patternsOf(c).some(isBadRegex))
  },
  {
    message: "steps.classify.text.pattern: must be a flat regex",
    isBroken: anyClassifier((c) => !patternsOf(c).every(isFlatPattern))
  },
  {
    message: "steps.classify.maxChars: must be an integer from 1 to 65536",
    isBroken: anyClassifier((c) => capsOf(c).some(isBadCharCap))
  },
  {
    message: "steps.classify.captures: onlyKey and integer are exclusive",
    isBroken: anyClassifier((c) => capturesOf(c).some(isTwoModes))
  },
  {
    message: "steps.classify.captures.integer: must be an integer range",
    isBroken: anyClassifier((c) => capturesOf(c).some(hasBadIntegerRange))
  }
];
var ApiDirectClassifyRules_default = API_DIRECT_CLASSIFY_RULES;

// src/Scrapers/Pipeline/Core/Builder/Captures/ApiDirectClassifySlotRules.ts
function slotsOf(classifier) {
  const captures = answerCapturesOf(classifier).map(([slot]) => slot);
  return [classifier.into, ...captures];
}
function capturesIntoCase(classifier) {
  const captures = answerCapturesOf(classifier);
  return captures.some(([slot]) => slot === classifier.into);
}
function stepWriteSlotsOf(step) {
  const derived = step.deriveCarry?.map((entry) => entry.into) ?? [];
  const slots = [step.finalUrlInto, step.formCapture?.into, step.locationCapture?.into, ...derived];
  return slots.filter((slot) => slot !== void 0);
}
function hasStepSlotClash(classifier, step) {
  const written = stepWriteSlotsOf(step);
  const slots = slotsOf(classifier);
  return slots.some((slot) => isExtractSlot(step, slot) || written.includes(slot));
}
function keepsCaseSlot(input) {
  const kept = input.call.sessionCarry ?? [];
  const classifiers = classifiersOf(input.call);
  return classifiers.some((classifier) => kept.includes(classifier.into));
}
function caseNamesOf(classifiers, slot) {
  const writers = classifiers.filter((classifier) => classifier.into === slot);
  return writers.flatMap(({ cases }) => cases.map((answerCase) => answerCase.name));
}
function hasStrayGuardText(step, classifiers) {
  if (step.runIf === void 0) return false;
  const names = caseNamesOf(classifiers, step.runIf.carry);
  if (names.length === 0) return false;
  return step.runIf.oneOf.some((text) => !names.includes(text));
}
function hasStrayGuard(input) {
  const classifiers = classifiersOf(input.call);
  const steps = allSteps(input.call);
  return steps.some((step) => hasStrayGuardText(step, classifiers));
}
var API_DIRECT_CLASSIFY_SLOT_RULES = [
  {
    message: "steps.classify.captures: a slot must not be into",
    isBroken: anyClassifier(capturesIntoCase)
  },
  {
    message: "steps.classify: slots must not be slots the step also writes",
    isBroken: anyClassifier(hasStepSlotClash)
  },
  { message: "steps.classify.into: must not be a sessionCarry slot", isBroken: keepsCaseSlot },
  {
    message: "steps.runIf: on a classifier slot, oneOf lists only case names",
    isBroken: hasStrayGuard
  }
];
var ApiDirectClassifySlotRules_default = API_DIRECT_CLASSIFY_SLOT_RULES;

// src/Scrapers/Pipeline/Core/Builder/Validation/ApiDirectOptionalRefRules.ts
var DATA_KEYS = ["$literal", "$join"];
var ROOT_OF_BODY = { keysAllowed: true, isKeyValue: false };
var ROOT_OF_HEADER = { keysAllowed: false, isKeyValue: false };
function isOptionalRef(node) {
  return node.optional === true;
}
function holdsStrayOptional(node, place) {
  if (typeof node !== "object" || node === null) return false;
  const canStand = place.keysAllowed && place.isKeyValue;
  if (Object.hasOwn(node, "$ref")) return isOptionalRef(node) && !canStand;
  if (DATA_KEYS.some((key) => Object.hasOwn(node, key))) return false;
  const inner = { ...place, isKeyValue: !Array.isArray(node) };
  const children2 = Object.values(node);
  return children2.some((child2) => holdsStrayOptional(child2, inner));
}
function hasStrayOptional(step) {
  const body = step.method === "GET" ? {} : step.body.shape;
  const templates = [body, step.queryTemplate];
  const headers = Object.values(step.headers ?? {});
  const isStrayTemplate = templates.some((t) => holdsStrayOptional(t, ROOT_OF_BODY));
  return isStrayTemplate || headers.some((h) => holdsStrayOptional(h, ROOT_OF_HEADER));
}
var API_DIRECT_OPTIONAL_REF_RULES = [
  {
    message: "steps: optional ref only as an object value",
    isBroken: anyStep(hasStrayOptional)
  }
];
var ApiDirectOptionalRefRules_default = API_DIRECT_OPTIONAL_REF_RULES;

// src/Scrapers/Pipeline/Core/Builder/Validation/ApiDirectUrlRules.ts
var CHECKED_DERIVATIONS = /* @__PURE__ */ new Set(["url-path-map", "url-compose"]);
function isRawWithTemplate(step) {
  return step.rawQuery !== void 0 && step.queryTemplate !== void 0;
}
function isUnguardedFinal(step) {
  return step.finalUrlInto !== void 0 && typeof step.redirect !== "object";
}
function isStaleFinal(step) {
  const slot = step.finalUrlInto;
  if (slot === void 0) return false;
  return slot.trim() === "" || isExtractSlot(step, slot);
}
function directSlotsOf(step) {
  return [
    step.finalUrlInto,
    step.formCapture?.into,
    step.locationCapture?.into,
    step.classify?.into,
    step.preHook?.intoCarryField
  ].filter((slot) => slot !== void 0);
}
function writesSlot(step, slot) {
  if (directSlotsOf(step).includes(slot)) return true;
  if (structuredSlotsOf(step).includes(slot)) return true;
  const derived = step.deriveCarry ?? [];
  if (derived.some((entry) => entry.into === slot)) return true;
  const captures = step.classify === void 0 ? [] : answerCapturesOf(step.classify);
  return captures.some(([written]) => written === slot) || isExtractSlot(step, slot);
}
function hasUrlRule(step, slot) {
  const derived = step.deriveCarry ?? [];
  if (derived.some((entry) => {
    return entry.into === slot && !CHECKED_DERIVATIONS.has(entry.op?.kind ?? "");
  }))
    return false;
  return allowedRulesOf(step, slot).length > 0;
}
function isUnruledAt(steps, index) {
  const slot = steps[index].urlFromCarry;
  if (slot === void 0) return false;
  if (steps[index].preHook?.intoCarryField === slot) return true;
  const writers = steps.slice(0, index).filter((step) => writesSlot(step, slot));
  return writers.length === 0 || writers.some((step) => !hasUrlRule(step, slot));
}
function hasUnruledInList(steps) {
  return steps.some((_step, index) => isUnruledAt(steps, index));
}
function hasUnruledCarriedUrl(input) {
  const resume = resumeStepsOf(input.call);
  return [input.call.steps, resume].some(hasUnruledInList);
}
var API_DIRECT_URL_RULES = [
  { message: "steps.rawQuery: not with queryTemplate", isBroken: anyStep(isRawWithTemplate) },
  {
    message: "steps.urlFromCarry: slot needs an earlier url rule",
    isBroken: hasUnruledCarriedUrl
  },
  { message: "steps.finalUrlInto: needs a manual redirect", isBroken: anyStep(isUnguardedFinal) },
  { message: "steps.finalUrlInto: must be a fresh slot", isBroken: anyStep(isStaleFinal) }
];
var ApiDirectUrlRules_default = API_DIRECT_URL_RULES;

// src/Scrapers/Pipeline/Core/Builder/Auth/ApiDirectCodecRules.ts
var CARRY_PREFIX3 = "carry.";
function isCodecOffJson(step) {
  if (step.codec === void 0) return false;
  const encoding = step.encoding ?? "json";
  const response = step.response ?? "json";
  return encoding !== "json" || response !== "json";
}
function codecsOf(input) {
  return allSteps(input.call).flatMap((step) => step.codec === void 0 ? [] : [step.codec]);
}
function isExchangeSlotless(codec) {
  if (codec.mode !== "exchange") return false;
  const slots = [codec.keyInto, codec.sessionInto];
  const isBlank2 = slots.some((slot) => slot.trim() === "");
  return isBlank2 || codec.keyInto === codec.sessionInto;
}
function slotsOf2(codec) {
  if (codec.mode === "sealed") {
    return [codec.keyRef, codec.sessionRef].map((ref) => ref.slice(CARRY_PREFIX3.length));
  }
  const privateSlot = codec.privateRef.slice(CARRY_PREFIX3.length);
  return [privateSlot, codec.keyInto, codec.sessionInto];
}
function hasSlotlessExchange(input) {
  return codecsOf(input).some(isExchangeSlotless);
}
function isBadEchoRef(codec) {
  if (codec.mode !== "exchange" || codec.echoRef === void 0) return false;
  const ref = codec.echoRef;
  if (typeof ref !== "string" || !ref.startsWith(CARRY_PREFIX3)) return true;
  const slot = ref.slice(CARRY_PREFIX3.length);
  return slot.trim() === "";
}
function hasBadEchoRef(input) {
  return codecsOf(input).some(isBadEchoRef);
}
function hasSessionCodecSlot(input) {
  const kept = input.call.sessionCarry ?? [];
  const slots = codecsOf(input).flatMap(slotsOf2);
  return slots.some((slot) => kept.includes(slot));
}
var API_DIRECT_CODEC_RULES = [
  {
    message: "steps.codec: needs a json body and a json response",
    isBroken: anyStep(isCodecOffJson)
  },
  {
    message: "steps.codec: exchange needs distinct keyInto and sessionInto",
    isBroken: hasSlotlessExchange
  },
  {
    message: "steps.codec: exchange echoRef needs a nonblank carry slot",
    isBroken: hasBadEchoRef
  },
  {
    message: "steps.codec: codec slots must not be sessionCarry slots",
    isBroken: hasSessionCodecSlot
  }
];
var ApiDirectCodecRules_default = API_DIRECT_CODEC_RULES;

// src/Scrapers/Pipeline/Core/Builder/Captures/ApiDirectStructuredUrlValidation.ts
function isRecord6(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isOrigin(value) {
  if (typeof value !== "string") return false;
  const parsed = URL.parse(value);
  return parsed?.protocol === "https:" && parsed.origin === value;
}
function isTextList(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
function isPathList(value) {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every((path5) => typeof path5 === "string" && path5.startsWith("/"));
}
function hasValidQuery(rule) {
  const query = Reflect.get(rule, "query");
  const exact = Reflect.get(rule, "exactQuery");
  if (exact !== void 0 && typeof exact !== "boolean") return false;
  if (query === void 0) return true;
  return isRecord6(query) && Object.values(query).every((value) => typeof value === "string");
}
function hasValidDeniedPaths(rule, denied) {
  if (Reflect.get(rule, "paths") !== void 0 || !isTextList(denied)) return false;
  return Reflect.get(rule, "query") === void 0 && Reflect.get(rule, "exactQuery") === void 0;
}
function hasValidPaths(rule) {
  const denied = Reflect.get(rule, "anyPathExcept");
  if (denied !== void 0) return hasValidDeniedPaths(rule, denied);
  const paths = Reflect.get(rule, "paths");
  return isPathList(paths) && hasValidQuery(rule);
}
function areSdkUrlRulesValid(value) {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every((rule) => {
    if (!isRecord6(rule)) return false;
    const origin = Reflect.get(rule, "origin");
    return isOrigin(origin) && hasValidPaths(rule);
  });
}
var ApiDirectStructuredUrlValidation_default = areSdkUrlRulesValid;

// src/Scrapers/Pipeline/Core/Builder/Validation/ApiDirectUrlComposeValidation.ts
var SAFE_PATH = /^\/[\w.~/-]*$/u;
function isRecord7(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isOrigin2(value) {
  if (typeof value !== "string") return false;
  const parsed = URL.parse(value);
  return parsed?.protocol === "https:" && parsed.origin === value;
}
function isSafePath(path5, base) {
  if (typeof path5 !== "string" || !SAFE_PATH.test(path5)) return false;
  return URL.parse(path5, base)?.pathname === path5;
}
function isRequiredKeys(value) {
  if (!Array.isArray(value) || value.length === 0) return false;
  if (!value.every((key) => typeof key === "string" && isQueryKey(key))) return false;
  return new Set(value).size === value.length;
}
function isMergeValid(value) {
  if (value === void 0) return true;
  if (!isRecord7(value)) return false;
  const key = Reflect.get(value, "setKey");
  if (typeof key !== "string" || !isQueryKey(key)) return false;
  const keys = Reflect.get(value, "requiredKeys");
  const source = Reflect.get(value, "source");
  return isRequiredKeys(keys) && ApiDirectStructuredUrlValidation_default(source);
}
function isUrlComposeValid(value) {
  const base = Reflect.get(value, "base");
  const path5 = Reflect.get(value, "path");
  const source = Reflect.get(value, "source");
  const url = Reflect.get(value, "url");
  const merge = Reflect.get(value, "merge");
  if (!isOrigin2(base) || path5 !== void 0 && !isSafePath(path5, base)) return false;
  if (!ApiDirectStructuredUrlValidation_default(source) || !ApiDirectStructuredUrlValidation_default(url)) return false;
  return isMergeValid(merge);
}
var ApiDirectUrlComposeValidation_default = isUrlComposeValid;

// src/Scrapers/Pipeline/Core/Builder/Validation/ApiDirectUrlPathMapValidation.ts
var SAFE_PATH2 = /^\/[\w.~/-]*$/u;
function isPathMap(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return entries.length > 0 && entries.every(([key, path5]) => {
    return isQueryKey(key) && typeof path5 === "string" && SAFE_PATH2.test(path5);
  });
}
function isUrlPathMapValid(value) {
  const key = Reflect.get(value, "key");
  const paths = Reflect.get(value, "paths");
  const source = Reflect.get(value, "source");
  const url = Reflect.get(value, "url");
  if (typeof key !== "string" || !isQueryKey(key)) return false;
  if (!isPathMap(paths)) return false;
  return ApiDirectStructuredUrlValidation_default(source) && ApiDirectStructuredUrlValidation_default(url);
}
var ApiDirectUrlPathMapValidation_default = isUrlPathMapValid;

// src/Scrapers/Pipeline/Core/Builder/Auth/ApiDirectDeriveRules.ts
var MAX_PAD_START = 64;
var KNOWN_OP_KINDS = /* @__PURE__ */ new Set([
  "format",
  "md5-hex",
  "url-query",
  "url-path-map",
  "url-compose"
]);
function derivationsOf(input) {
  const steps = allSteps(input.call);
  const stepDerived = steps.flatMap((step) => step.deriveCarry ?? []);
  return [...input.call.derivedCarry ?? [], ...stepDerived];
}
function opsOf(input) {
  const derived = derivationsOf(input);
  return derived.flatMap((entry) => entry.op === void 0 ? [] : [entry.op]);
}
function anyOp(isBad) {
  return (input) => opsOf(input).some(isBad);
}
function anyFormatRule(isBad) {
  return anyOp((op) => op.kind === "format" && op.rules.some(isBad));
}
function isUnknownKind(op) {
  return !KNOWN_OP_KINDS.has(op.kind);
}
function isBadQuery(derived) {
  const op = derived.op;
  if (op?.kind !== "url-query") return false;
  return derived.parts.length !== 1 || !isQueryKey(op.key);
}
function hasBadQuery(input) {
  return derivationsOf(input).some(isBadQuery);
}
function hasBadBlankPolicy(op) {
  if (op.kind !== "url-query") return false;
  const policy = Reflect.get(op, "rejectBlank");
  return policy !== void 0 && policy !== true;
}
function isBadPathMap(derived) {
  const op = derived.op;
  if (op?.kind !== "url-path-map") return false;
  if (derived.transform !== void 0 || derived.truncateBytes !== void 0) return true;
  return derived.parts.length !== 1 || !ApiDirectUrlPathMapValidation_default(op);
}
function hasBadPathMap(input) {
  return derivationsOf(input).some(isBadPathMap);
}
function isBadCompose(derived) {
  const op = derived.op;
  if (op?.kind !== "url-compose") return false;
  if (derived.transform !== void 0 || derived.truncateBytes !== void 0) return true;
  if (derived.separator !== void 0 || !ApiDirectUrlComposeValidation_default(op)) return true;
  return derived.parts.length !== (op.merge === void 0 ? 1 : 3);
}
function hasBadCompose(input) {
  return derivationsOf(input).some(isBadCompose);
}
function hasNoRule(op) {
  return op.kind === "format" && op.rules.length === 0;
}
function isUncompilable(rule) {
  return anchoredPattern(rule.pattern) === false;
}
function isNonFlat(rule) {
  const { pattern } = rule;
  const anchored = [pattern, `^${pattern}`, `${pattern}$`, `^${pattern}$`];
  return !anchored.some(isFlatPattern);
}
function isBadPadStart(rule) {
  const width = rule.padStart;
  if (width === void 0) return false;
  return !Number.isInteger(width) || width < 0 || width > MAX_PAD_START;
}
var API_DIRECT_DERIVE_RULES = [
  {
    message: "derive.op.kind: must be format, md5-hex, url-query, url-path-map or url-compose",
    isBroken: anyOp(isUnknownKind)
  },
  { message: "derive.op.url-query: needs one part and a valid key", isBroken: hasBadQuery },
  {
    message: "derive.op.url-query.rejectBlank: must be true when set",
    isBroken: anyOp(hasBadBlankPolicy)
  },
  { message: "derive.op.url-path-map: invalid mapping", isBroken: hasBadPathMap },
  { message: "derive.op.url-compose: invalid composition", isBroken: hasBadCompose },
  { message: "derive.op.rules: needs at least one rule", isBroken: anyOp(hasNoRule) },
  { message: "derive.op.rules.pattern: must compile", isBroken: anyFormatRule(isUncompilable) },
  {
    message: "derive.op.rules.pattern: must be a flat regex",
    isBroken: anyFormatRule(isNonFlat)
  },
  {
    message: "derive.op.rules.padStart: must be an integer from 0 to 64",
    isBroken: anyFormatRule(isBadPadStart)
  }
];
var ApiDirectDeriveRules_default = API_DIRECT_DERIVE_RULES;

// src/Scrapers/Pipeline/Core/Builder/Auth/ApiDirectGenerateRules.ts
function isTargetless(generator) {
  if (generator.kind !== "rsa-key") return false;
  return generator.keyInto === void 0 && generator.spkiSha256HexInto === void 0;
}
function isCsrIncomplete(generator) {
  if (generator.kind !== "pkcs10-csr") return false;
  return generator.subject.length === 0 || generator.into.trim() === "";
}
function isEcdhSlotless(generator) {
  if (generator.kind !== "ecdh-key") return false;
  const slots = [generator.publicInto, generator.privateInto];
  const isBlank2 = slots.some((slot) => slot.trim() === "");
  return isBlank2 || generator.publicInto === generator.privateInto;
}
function privateSlotsOf(generator) {
  if (generator.kind !== "ecdh-key") return [];
  return [generator.privateInto];
}
function anyGenerator(input, check) {
  const generators = allSteps(input.call).flatMap((step) => step.generate ?? []);
  return generators.some(check);
}
function hasTargetlessGenerator(input) {
  return anyGenerator(input, isTargetless);
}
function hasIncompleteCsr(input) {
  return anyGenerator(input, isCsrIncomplete);
}
function hasSlotlessEcdh(input) {
  return anyGenerator(input, isEcdhSlotless);
}
function hasSessionPrivateKey(input) {
  const kept = input.call.sessionCarry ?? [];
  const generators = allSteps(input.call).flatMap((step) => step.generate ?? []);
  const privateSlots = generators.flatMap(privateSlotsOf);
  return privateSlots.some((slot) => kept.includes(slot));
}
var MAX_RANDOM_HEX_BYTES = 64;
function isBadRandomHex(entry) {
  if (typeof entry === "string" || entry.bootstrap?.kind !== "random-hex") return false;
  const bytes = entry.bootstrap.bytes;
  const isCount = Number.isInteger(bytes) && bytes >= 1;
  return !isCount || bytes > MAX_RANDOM_HEX_BYTES;
}
function hasBadRandomHex(input) {
  const seeds = input.call.seedCarryFromCreds ?? [];
  return seeds.some(isBadRandomHex);
}
function isBadFreshSeed(entry) {
  if (typeof entry === "string") return false;
  const mode = Reflect.get(entry, "alwaysBootstrap");
  if (mode === void 0) return false;
  const bootstrap = entry.bootstrap;
  return mode !== true || !isRandomBootstrap(bootstrap);
}
function hasBadFreshSeed(input) {
  return (input.call.seedCarryFromCreds ?? []).some(isBadFreshSeed);
}
function isConflictingSeed(entry) {
  if (typeof entry === "string") return false;
  return entry.ifAbsent === true && entry.alwaysBootstrap === true;
}
function hasConflictingSeed(input) {
  return (input.call.seedCarryFromCreds ?? []).some(isConflictingSeed);
}
var API_DIRECT_GENERATE_RULES = [
  {
    message: "steps.generate: rsa-key needs keyInto or spkiSha256HexInto",
    isBroken: hasTargetlessGenerator
  },
  {
    message: "steps.generate: pkcs10-csr needs a subject and into",
    isBroken: hasIncompleteCsr
  },
  {
    message: "steps.generate: ecdh-key needs distinct publicInto and privateInto",
    isBroken: hasSlotlessEcdh
  },
  {
    message: "steps.generate: ecdh-key privateInto must not be a sessionCarry slot",
    isBroken: hasSessionPrivateKey
  },
  {
    message: "seedCarryFromCreds: random-hex needs integer bytes from 1 to 64",
    isBroken: hasBadRandomHex
  },
  {
    message: "seedCarryFromCreds: alwaysBootstrap needs a random bootstrap",
    isBroken: hasBadFreshSeed
  },
  {
    message: "seedCarryFromCreds: ifAbsent cannot be combined with alwaysBootstrap",
    isBroken: hasConflictingSeed
  },
  ...ApiDirectDeriveRules_default,
  ...ApiDirectCodecRules_default,
  ...ApiDirectUrlRules_default,
  ...ApiDirectOptionalRefRules_default,
  ...ApiDirectClassifyRules_default,
  ...ApiDirectClassifySlotRules_default
];
var ApiDirectGenerateRules_default = API_DIRECT_GENERATE_RULES;

// src/Scrapers/Pipeline/Core/Builder/Auth/ApiDirectSealRules.ts
var KNOWN_SEAL_KINDS = {
  "rsa-pkcs1-block-xor": true,
  "rsa-pkcs1-v15": true
};
var PRINTABLE_ASCII3 = /^[\u0020-\u007E]*$/;
var MAX_SEED_CHARS = 64;
var MAX_BLOCK_CHARS = 53;
function isIntIn(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}
function isAscii(text) {
  return typeof text === "string" && PRINTABLE_ASCII3.test(text);
}
function isUnknownKind2(seal) {
  return !Object.hasOwn(KNOWN_SEAL_KINDS, seal.kind);
}
var VALUE_NODE_KEYS = ["$ref", "$literal", "$join"];
function isRecordShape(shape) {
  if (typeof shape !== "object" || Array.isArray(shape)) return false;
  return !VALUE_NODE_KEYS.some((key) => Object.hasOwn(shape, key));
}
function isHostless(_seal, step) {
  if (step.method === "GET") return true;
  return !isRecordShape(step.body.shape);
}
function blockXorTargets(seal) {
  return [seal.writeTo];
}
function pkcs1Targets(seal) {
  const fields = seal.fields;
  if (fields === void 0) return [];
  return fields.map((field) => field.writeTo);
}
var WRITE_TARGETS = {
  "rsa-pkcs1-block-xor": blockXorTargets,
  "rsa-pkcs1-v15": pkcs1Targets
};
function readSeal(readers, seal, unknown) {
  if (isUnknownKind2(seal)) return unknown;
  const reader = readers[seal.kind];
  return reader(seal);
}
var BAD_TILDE_ESCAPE = /~(?:[^01]|$)/u;
function isBadTarget(pointer) {
  return !pointer.startsWith("/") || pointer.length < 2 || BAD_TILDE_ESCAPE.test(pointer);
}
function isBadPointer2(seal) {
  return readSeal(WRITE_TARGETS, seal, []).some(isBadTarget);
}
function isTargetPrefix(prefix, target) {
  return prefix.every((part, index) => part === target[index]);
}
function overlapsEarlier(target, index, targets) {
  const previous = targets.slice(0, index);
  return previous.some(
    (other) => isTargetPrefix(target, other) || isTargetPrefix(other, target)
  );
}
function hasBadFields(seal) {
  const targets = readSeal(WRITE_TARGETS, seal, ["/"]);
  const paths = targets.map(decodePointerSegments);
  return paths.length === 0 || paths.some((path5, index, all) => overlapsEarlier(path5, index, all));
}
function isSeedSound(params) {
  if (!isIntIn(params.seedLength, 1, MAX_SEED_CHARS)) return false;
  return isAscii(params.seedAlphabet) && params.seedAlphabet.length > 0;
}
function isFramingSound(params) {
  const framing = [params.prefix, params.blockSeparator, params.envelopeTerminator];
  if (!framing.every(isAscii)) return false;
  return params.blockSeparator.length > 0 && params.envelopeTerminator.length > 0;
}
function hasBadBlockXorParams(seal) {
  const { params } = seal;
  const exponent = params.exponent;
  const isExponentSound = Number.isSafeInteger(exponent) && exponent >= 3 && exponent % 2 === 1;
  if (!isExponentSound || !isSeedSound(params)) return true;
  return !isIntIn(params.blockChars, 1, MAX_BLOCK_CHARS) || !isFramingSound(params);
}
function hasNoParams() {
  return false;
}
var PARAM_CHECKS = {
  "rsa-pkcs1-block-xor": hasBadBlockXorParams,
  "rsa-pkcs1-v15": hasNoParams
};
function hasBadParams(seal) {
  return readSeal(PARAM_CHECKS, seal, false);
}
function anySealBroken(input, check) {
  const steps = allSteps(input.call);
  return steps.some((step) => step.seal !== void 0 && check(step.seal, step));
}
function sealRule(message, check) {
  return {
    message,
    /**
     * Whether the rule is broken.
     * @param input - Rule input.
     * @returns True when a seal fails the check.
     */
    isBroken: (input) => anySealBroken(input, check)
  };
}
var API_DIRECT_SEAL_RULES = [
  sealRule("steps.seal.kind: unknown seal kind", isUnknownKind2),
  sealRule("steps.seal: needs a POST step with a record body", isHostless),
  sealRule("steps.seal.writeTo: must be a JSON pointer", isBadPointer2),
  sealRule(
    "steps.seal.fields: needs at least one field with non-overlapping writeTo paths",
    hasBadFields
  ),
  sealRule("steps.seal.params: out of range", hasBadParams)
];
var ApiDirectSealRules_default = API_DIRECT_SEAL_RULES;

// src/Scrapers/Pipeline/Core/Builder/Auth/ApiDirectPersistentAuthRules.ts
function isUnknownKind3(input) {
  const block = input.call.persistentAuth;
  if (block === void 0) return false;
  return !isPersistentAuthKind(block.kind);
}
function isDeviceIdFieldInvalid(input) {
  const block = input.call.persistentAuth;
  if (block === void 0) return false;
  const { deviceIdField } = block;
  return typeof deviceIdField !== "string" || deviceIdField.trim() === "";
}
var API_DIRECT_PERSISTENT_AUTH_RULES = [
  {
    message: "persistentAuth.kind: must be bound-device or device-memory",
    isBroken: isUnknownKind3
  },
  {
    message: "persistentAuth.deviceIdField: must not be blank",
    isBroken: isDeviceIdFieldInvalid
  }
];
var ApiDirectPersistentAuthRules_default = API_DIRECT_PERSISTENT_AUTH_RULES;

// src/Scrapers/Pipeline/Core/Builder/Auth/ApiDirectSessionRules.ts
function isServerSlot(step, slot) {
  const capture = step.structuredCapture;
  const isScriptSlot = capture?.kind === "script-json" && capture.into === slot;
  return isScriptSlot || step.finalUrlInto === slot || isExtractSlot(step, slot);
}
function isStepExtract(input, slot) {
  const steps = allSteps(input.call);
  return steps.some((step) => isServerSlot(step, slot));
}
function hasUnknownSessionSlot(input) {
  const slots = input.call.sessionCarry ?? [];
  return !slots.every((slot) => isStepExtract(input, slot));
}
function isIsolateWithoutJar(input) {
  return input.call.cookieHandoff === "isolate" && !hasCookieDomains(input);
}
var API_DIRECT_SESSION_RULES = [
  { message: "sessionCarry: each slot must name a step extract", isBroken: hasUnknownSessionSlot },
  {
    message: "cookieHandoff: isolate not allowed without transport.cookieDomains",
    isBroken: isIsolateWithoutJar
  },
  ...ApiDirectPersistentAuthRules_default
];
var ApiDirectSessionRules_default = API_DIRECT_SESSION_RULES;

// src/Scrapers/Pipeline/Core/Builder/Auth/ApiDirectWarmBundleRules.ts
function isBundleBroken(input, check) {
  const bundle = carryBundleWarmOf(input.call);
  return bundle !== false && check(bundle, input);
}
function isUnboundFields(fields) {
  return fields.length === 0 || fields.some((field) => field.trim().length === 0);
}
function isUnboundBundle(bundle) {
  return isUnboundFields(bundle.accountFields);
}
function isSlotless(bundle) {
  return bundle.slots.length === 0;
}
function rsaKeySlots(generator) {
  return [generator.keyInto, generator.spkiSha256HexInto];
}
function csrSlots(generator) {
  return [generator.into];
}
function ecdhKeySlots(generator) {
  return [generator.publicInto, generator.privateInto];
}
var GENERATED_SLOTS = { "rsa-key": rsaKeySlots, "pkcs10-csr": csrSlots, "ecdh-key": ecdhKeySlots };
function slotsOfKind(generator) {
  const kind = generator.kind;
  const slotsOf3 = GENERATED_SLOTS[kind];
  return slotsOf3(generator);
}
function generatedSlots(generator) {
  const outputs = slotsOfKind(generator);
  return outputs.filter((slot) => slot !== void 0);
}
function isFilledBy(step, slot) {
  if (isExtractSlot(step, slot)) return true;
  const outputs = (step.generate ?? []).flatMap(generatedSlots);
  return outputs.includes(slot);
}
function seededFields(call) {
  return (call.seedCarryFromCreds ?? []).map(
    (entry) => typeof entry === "string" ? entry : entry.field
  );
}
function hasUnfilledSlot(bundle, input) {
  const steps = input.call.steps;
  const seeded = seededFields(input.call);
  return bundle.slots.some(
    (slot) => !seeded.includes(slot) && !steps.some((step) => isFilledBy(step, slot))
  );
}
function isJarWithoutDomains(bundle, input) {
  return bundle.cookies && !hasCookieDomains(input);
}
function isBundleUnbound(input) {
  return isBundleBroken(input, isUnboundBundle);
}
function isBundleSlotless(input) {
  return isBundleBroken(input, isSlotless);
}
function isBundleSlotUnfilled(input) {
  return isBundleBroken(input, hasUnfilledSlot);
}
function isBundleJarWithoutDomains(input) {
  return isBundleBroken(input, isJarWithoutDomains);
}
function isRawBindingPartial(input) {
  const warm = carryWarmOf(input.call);
  if (warm === false) return false;
  return warm.provider === void 0 !== (warm.accountFields === void 0);
}
function isRawProviderBlank(input) {
  const warm = carryWarmOf(input.call);
  return warm !== false && warm.provider?.trim().length === 0;
}
function isRawAccountsUnbound(input) {
  const warm = carryWarmOf(input.call);
  if (warm === false || warm.accountFields === void 0) return false;
  return isUnboundFields(warm.accountFields);
}
function isAccountTagKeyBlank(input) {
  return input.call.warmStart?.accountTagKey?.trim().length === 0;
}
var API_DIRECT_WARM_BUNDLE_RULES = [
  { message: "warmStart.accountTagKey: must not be blank", isBroken: isAccountTagKeyBlank },
  {
    message: "warmStart: provider and accountFields must be declared together",
    isBroken: isRawBindingPartial
  },
  { message: "warmStart.provider: must not be blank", isBroken: isRawProviderBlank },
  {
    message: "warmStart.accountFields: must name a creds field, none blank",
    isBroken: isRawAccountsUnbound
  },
  {
    message: "warmStart.accountFields: must name a creds field, none blank",
    isBroken: isBundleUnbound
  },
  { message: "warmStart.slots: must not be empty", isBroken: isBundleSlotless },
  {
    message: "warmStart.slots: each slot must be filled by a step or a creds seed",
    isBroken: isBundleSlotUnfilled
  },
  {
    message: "warmStart.cookies: not allowed without transport.cookieDomains",
    isBroken: isBundleJarWithoutDomains
  }
];

// src/Scrapers/Pipeline/Core/Builder/Captures/ApiDirectFormCaptureRules.ts
function anyCapture(isBad) {
  return anyStep((step) => step.formCapture !== void 0 && isBad(step.formCapture));
}
function isCaptureOffText(step) {
  return step.formCapture !== void 0 && step.response !== "text";
}
function isUnnamed(capture) {
  return capture.form === "" || capture.into === "";
}
function isBadAction(capture) {
  if (!URL.canParse(capture.action)) return true;
  const url = new URL(capture.action);
  return url.protocol !== "https:" || url.href !== capture.action;
}
function isBadCount(capture) {
  const { minFields, maxFields } = capture;
  if (!Number.isInteger(minFields) || !Number.isInteger(maxFields)) return true;
  return minFields < 1 || maxFields < minFields;
}
function isBadNames(capture) {
  const names = [...capture.required, ...capture.forbidden];
  if (!names.every((name) => FORM_FIELD_NAME.test(name))) return true;
  return capture.required.some((name) => capture.forbidden.includes(name));
}
var API_DIRECT_FORM_CAPTURE_RULES = [
  { message: "steps.formCapture: needs a text response", isBroken: anyStep(isCaptureOffText) },
  {
    message: "steps.formCapture: form and into must not be empty",
    isBroken: anyCapture(isUnnamed)
  },
  {
    message: "steps.formCapture.action: must be an absolute https URL",
    isBroken: anyCapture(isBadAction)
  },
  {
    message: "steps.formCapture: needs integers 1 <= minFields <= maxFields",
    isBroken: anyCapture(isBadCount)
  },
  {
    message: "steps.formCapture: field names must be valid and disjoint",
    isBroken: anyCapture(isBadNames)
  }
];
var ApiDirectFormCaptureRules_default = API_DIRECT_FORM_CAPTURE_RULES;

// src/Scrapers/Pipeline/Core/Builder/Captures/ApiDirectLocationCaptureRules.ts
function isCaptureOffText2(step) {
  return step.locationCapture !== void 0 && step.response !== "text";
}
function isUnnamed2(step) {
  const capture = step.locationCapture;
  if (capture === void 0) return false;
  return capture.into.trim() === "" || capture.userAgent === "" || capture.url.length === 0;
}
function isStaleSlot(step) {
  const into = step.locationCapture?.into;
  if (into === void 0) return false;
  if (into === step.finalUrlInto || into === step.formCapture?.into) return true;
  return isExtractSlot(step, into);
}
var API_DIRECT_LOCATION_CAPTURE_RULES = [
  { message: "steps.locationCapture: needs a text response", isBroken: anyStep(isCaptureOffText2) },
  {
    message: "steps.locationCapture: into, userAgent and url must not be empty",
    isBroken: anyStep(isUnnamed2)
  },
  { message: "steps.locationCapture: must be a fresh slot", isBroken: anyStep(isStaleSlot) }
];
var ApiDirectLocationCaptureRules_default = API_DIRECT_LOCATION_CAPTURE_RULES;

// src/Scrapers/Pipeline/Core/Builder/Captures/ApiDirectJwtCaptureValidation.ts
function isRecord8(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isBoundedClaimPointer(pointer, maxChars) {
  if (typeof pointer !== "string" || !isBodyPointer(pointer)) return false;
  return typeof maxChars === "number" && !isBadCharCap(maxChars);
}
function isClaimSlot(value) {
  if (!isRecord8(value)) return false;
  const { pointer, maxChars, rejectBlank } = value;
  if (!isBoundedClaimPointer(pointer, maxChars)) return false;
  return rejectBlank === void 0 || rejectBlank === true;
}
function isBindingMap(value) {
  if (!isRecord8(value)) return false;
  const entries = Object.entries(value);
  return entries.length > 0 && entries.every(([pointer, ref]) => isBodyPointer(pointer) && isCookieRef(ref));
}
function isCaptureMap(value, source) {
  if (!isRecord8(value)) return false;
  return Object.entries(value).every(([slot, claim]) => {
    return slot.trim() !== "" && slot !== source && isClaimSlot(claim);
  });
}
function isJwtClaimsCaptureValid(capture) {
  const from = Reflect.get(capture, "from");
  const max = Reflect.get(capture, "maxTokenChars");
  if (typeof from !== "string" || from.trim() === "") return false;
  if (typeof max !== "number" || isBadCharCap(max)) return false;
  const bindings = Reflect.get(capture, "equals");
  const outputs = Reflect.get(capture, "captures");
  return isBindingMap(bindings) && isCaptureMap(outputs, from);
}
var ApiDirectJwtCaptureValidation_default = isJwtClaimsCaptureValid;

// src/Scrapers/Pipeline/Core/Builder/Captures/ApiDirectScriptJsonValidation.ts
function hasFieldAndBound(capture) {
  const field = Reflect.get(capture, "field");
  const max = Reflect.get(capture, "maxChars");
  return typeof field === "string" && field.trim() !== "" && typeof max === "number" && !isBadCharCap(max);
}
function hasSafePattern(capture) {
  const pattern = Reflect.get(capture, "pattern");
  return typeof pattern === "string" && !isBadRegex(pattern) && isFlatPattern(pattern);
}
function isScriptJsonCaptureValid(capture) {
  return hasFieldAndBound(capture) && hasSafePattern(capture);
}
var ApiDirectScriptJsonValidation_default = isScriptJsonCaptureValid;

// src/Scrapers/Pipeline/Core/Builder/Captures/ApiDirectStructuredCaptureRules.ts
function isSdkCaptureValid(capture) {
  const url = Reflect.get(capture, "url");
  return ApiDirectStructuredUrlValidation_default(url);
}
var CAPTURE_CHECKS = {
  "sdk-reference": isSdkCaptureValid,
  "script-json": ApiDirectScriptJsonValidation_default,
  "jwt-claims": ApiDirectJwtCaptureValidation_default
};
function isOffText(step) {
  const capture = step.structuredCapture;
  if (typeof capture !== "object" || capture === null) return false;
  return Reflect.get(capture, "kind") !== "jwt-claims" && step.response !== "text";
}
function isInvalid(step) {
  const capture = step.structuredCapture;
  if (capture === void 0) return false;
  if (typeof capture !== "object" || capture === null) return true;
  const kind = Reflect.get(capture, "kind");
  const into = Reflect.get(capture, "into");
  if (typeof kind !== "string" || !Object.hasOwn(CAPTURE_CHECKS, kind)) return true;
  if (kind !== "jwt-claims" && (typeof into !== "string" || into.trim() === "")) return true;
  return !CAPTURE_CHECKS[kind](capture);
}
function hasIndirectConflict(step, slot) {
  const cases = step.classify === void 0 ? [] : answerCapturesOf(step.classify);
  if (cases.some(([written]) => written === slot)) return true;
  if ((step.generate ?? []).flatMap(generatedSlots).includes(slot)) return true;
  const codec = step.codec;
  return codec?.mode === "exchange" && [codec.keyInto, codec.sessionInto].includes(slot);
}
function hasDirectConflict(step, slot) {
  const direct = [
    step.finalUrlInto,
    step.formCapture?.into,
    step.locationCapture?.into,
    step.classify?.into,
    step.preHook?.intoCarryField
  ];
  return direct.includes(slot) || isExtractSlot(step, slot);
}
function isConflicting(step, slot) {
  if (hasDirectConflict(step, slot)) return true;
  if (hasIndirectConflict(step, slot)) return true;
  return step.deriveCarry?.some((entry) => entry.into === slot) ?? false;
}
function isStale(step) {
  const slots = structuredSlotsOf(step);
  return slots.some((slot) => isConflicting(step, slot));
}
var API_DIRECT_STRUCTURED_CAPTURE_RULES = [
  { message: "steps.structuredCapture: needs a text response", isBroken: anyStep(isOffText) },
  { message: "steps.structuredCapture: invalid capture", isBroken: anyStep(isInvalid) },
  { message: "steps.structuredCapture: must be a fresh slot", isBroken: anyStep(isStale) }
];
var ApiDirectStructuredCaptureRules_default = API_DIRECT_STRUCTURED_CAPTURE_RULES;

// src/Scrapers/Pipeline/Core/Builder/Captures/ApiDirectTextRules.ts
var MAX_TEXT_CHARS = 2097152;
var REPEATED_GROUP = /\)[*+{]/u;
function scanPatternChar(scan, char) {
  if (scan.escaped) scan.escaped = false;
  else if (char === "\\") scan.escaped = true;
  else if (char === "[" && !scan.inClass) scan.inClass = true;
  else if (char === "]" && scan.inClass) scan.inClass = false;
  else if (!scan.inClass) scan.structure.push(char);
  return scan;
}
function patternStructure(pattern) {
  let scan = { escaped: false, inClass: false, structure: [] };
  for (const char of pattern) scan = scanPatternChar(scan, char);
  return scan.structure.join("");
}
function anyCapture2(isBad) {
  return anyStep((step) => Object.values(step.textCaptures ?? {}).some(isBad));
}
function isCaptureOffText3(step) {
  return step.textCaptures !== void 0 && step.response !== "text";
}
function isCapOffText(step) {
  return step.maxTextChars !== void 0 && step.response !== "text";
}
function isBadTextCap(step) {
  const cap = step.maxTextChars;
  if (cap === void 0) return false;
  return !Number.isInteger(cap) || cap < 1 || cap > MAX_TEXT_CHARS;
}
function compiled(pattern) {
  try {
    return new RegExp(pattern, "g");
  } catch {
    return false;
  }
}
function isUncompilable2(capture) {
  return compiled(capture.pattern) === false;
}
function repeatsGroup(capture) {
  const structure = patternStructure(capture.pattern);
  return REPEATED_GROUP.test(structure);
}
function groupCount(pattern) {
  const emptyMatch = compiled(`${pattern}|`);
  const groups = emptyMatch === false ? null : emptyMatch.exec("");
  return groups === null ? 0 : groups.length - 1;
}
function isBadGroup(capture) {
  if (isUncompilable2(capture)) return false;
  const { group } = capture;
  if (!Number.isInteger(group) || group < 0) return true;
  return group > groupCount(capture.pattern);
}
var API_DIRECT_TEXT_RULES = [
  { message: "steps.textCaptures: need a text response", isBroken: anyStep(isCaptureOffText3) },
  { message: "steps.maxTextChars: needs a text response", isBroken: anyStep(isCapOffText) },
  {
    message: "steps.maxTextChars: must be an integer from 1 to 2097152",
    isBroken: anyStep(isBadTextCap)
  },
  { message: "steps.textCaptures.pattern: must compile", isBroken: anyCapture2(isUncompilable2) },
  {
    message: "steps.textCaptures.pattern: must not repeat a group",
    isBroken: anyCapture2(repeatsGroup)
  },
  {
    message: "steps.textCaptures.group: must name a group of its pattern",
    isBroken: anyCapture2(isBadGroup)
  },
  ...ApiDirectFormCaptureRules_default,
  ...ApiDirectLocationCaptureRules_default,
  ...ApiDirectStructuredCaptureRules_default
];
var ApiDirectTextRules_default = API_DIRECT_TEXT_RULES;

// src/Scrapers/Pipeline/Core/Builder/Transport/ApiDirectClientCertRules.ts
function dynamicCertOf(input) {
  if (input.transport === false) return false;
  return input.transport.clientCert ?? false;
}
function isStepCertWithoutBlock(input) {
  if (dynamicCertOf(input) !== false) return false;
  return allSteps(input.call).some((step) => step.clientCert !== void 0);
}
function isExactHttpsOrigin(origin) {
  const parsed = URL.parse(origin);
  if (parsed === null) return false;
  return parsed.protocol === "https:" && parsed.origin === origin;
}
function hasInexactOrigin(input) {
  const cert = dynamicCertOf(input);
  if (cert === false) return false;
  return !isExactHttpsOrigin(cert.origin);
}
function isDynamicWithRegistered(input) {
  if (input.transport === false) return false;
  return input.transport.clientCert !== void 0 && input.transport.requiresClientCert === true;
}
var API_DIRECT_CLIENT_CERT_RULES = [
  {
    message: "steps.clientCert: not allowed without transport.clientCert",
    isBroken: isStepCertWithoutBlock
  },
  {
    message: "transport.clientCert.origin: must be an exact https origin",
    isBroken: hasInexactOrigin
  },
  {
    message: "transport.clientCert: not allowed with transport.requiresClientCert",
    isBroken: isDynamicWithRegistered
  }
];
var ApiDirectClientCertRules_default = API_DIRECT_CLIENT_CERT_RULES;

// src/Scrapers/Pipeline/Core/Builder/Transport/ApiDirectMergeRules.ts
var LEAF_KEYS = ["$literal", "$ref", "$join"];
function isMergeRoot(shape) {
  if (Array.isArray(shape)) return false;
  const keys = Object.keys(shape);
  return keys.length === 1 && keys[0] === "$merge";
}
function holdsMerge(node) {
  if (typeof node !== "object" || node === null) return false;
  if (Object.hasOwn(node, "$merge")) return true;
  if (LEAF_KEYS.some((key) => Object.hasOwn(node, key))) return false;
  const children2 = Object.values(node);
  return children2.some(holdsMerge);
}
function walkedBodyOf(step) {
  if (step.method === "GET") return {};
  const { shape } = step.body;
  const isForm = FORM_BODY_ENCODINGS.includes(step.encoding ?? "json");
  if (!isForm || !isMergeRoot(shape)) return shape;
  return shape.$merge;
}
function hasStrayMerge(step) {
  const headers = Object.values(step.headers ?? {});
  const body = walkedBodyOf(step);
  return [body, step.queryTemplate, ...headers].some(holdsMerge);
}
var API_DIRECT_MERGE_RULES = [
  {
    message: "steps: $merge belongs only at the root of a form body",
    isBroken: anyStep(hasStrayMerge)
  }
];

// src/Scrapers/Pipeline/Core/Builder/Transport/ApiDirectFormRules.ts
var CARRY_BASE = /^carry\.\S+$/u;
function isScalarLiteral(value) {
  if (typeof value === "string" || typeof value === "boolean") return true;
  return typeof value === "number" && Number.isFinite(value);
}
function isRefToken(value) {
  return typeof value === "string";
}
function isJoinSpec(value) {
  if (typeof value !== "object" || value === null) return false;
  return Array.isArray(value.parts);
}
var FORM_LEAF_CHECKS = {
  $ref: isRefToken,
  $literal: isScalarLiteral,
  $join: isJoinSpec
};
function isFormLeaf(node) {
  if (typeof node !== "object" || node === null || Array.isArray(node)) return false;
  const leaf = node;
  const keys = Object.keys(leaf);
  if (keys.length !== 1 || !Object.hasOwn(FORM_LEAF_CHECKS, keys[0])) return false;
  return FORM_LEAF_CHECKS[keys[0]](leaf[keys[0]]);
}
function isFlatRecord(shape) {
  if (typeof shape !== "object" || shape === null || Array.isArray(shape)) return false;
  const values = Object.values(shape);
  return values.every(isFormLeaf);
}
function isFlatMerge(payload) {
  if (typeof payload !== "object" || payload === null) return false;
  const { base, set } = payload;
  if (typeof base !== "string" || !CARRY_BASE.test(base)) return false;
  return isFlatRecord(set);
}
function isFlatShape(shape) {
  if (!isMergeRoot(shape)) return isFlatRecord(shape);
  const { $merge: payload } = shape;
  return isFlatMerge(payload);
}
function isNestedForm(step) {
  if (step.method === "GET" || !FORM_BODY_ENCODINGS.includes(step.encoding ?? "json")) {
    return false;
  }
  return !isFlatShape(step.body.shape);
}
function isTextShape(shape) {
  if (Array.isArray(shape)) return false;
  const keys = Object.keys(shape);
  return keys.length === 1 && keys[0] === "text";
}
function isLooseText(step) {
  if (step.method === "GET" || step.encoding !== "text") return false;
  return !isTextShape(step.body.shape);
}
function hasNestedForm(input) {
  return allSteps(input.call).some(isNestedForm);
}
function hasLooseText(input) {
  return allSteps(input.call).some(isLooseText);
}
var API_DIRECT_FORM_RULES = [
  { message: "steps.body: a form body must be a flat record", isBroken: hasNestedForm },
  { message: "steps.body: a text body must be exactly { text }", isBroken: hasLooseText },
  ...API_DIRECT_MERGE_RULES
];
var ApiDirectFormRules_default = API_DIRECT_FORM_RULES;

// src/Scrapers/Pipeline/Core/Builder/Transport/ApiDirectTransportRules.ts
var MAX_REDIRECT_HOPS = 10;
function manualOf(step) {
  const policy = step.redirect;
  return typeof policy === "object" ? [policy] : [];
}
function manualPolicies(input) {
  const steps = allSteps(input.call);
  return steps.flatMap(manualOf);
}
function readsBodyExtracts(step) {
  const optional = step.optionalExtractsToCarry ?? {};
  const count = Object.keys(step.extractsToCarry).length + Object.keys(optional).length;
  return count > 0;
}
function readsBody(step) {
  const hasBankErrorGuard = (step.failIfPresent?.length ?? 0) > 0;
  return readsBodyExtracts(step) || step.outcome !== void 0 || hasBankErrorGuard;
}
function isDocumentReadingBody(input) {
  const steps = allSteps(input.call);
  return steps.some((step) => step.response === "document" && readsBody(step));
}
function isMarkerOffDocument(input) {
  const steps = allSteps(input.call);
  return steps.some(
    (step) => step.documentMarker !== void 0 && step.response !== "document"
  );
}
function manualPoliciesOn(input, method) {
  const steps = allSteps(input.call);
  const ofMethod = steps.filter((step) => (step.method ?? "POST") === method);
  return ofMethod.flatMap(manualOf);
}
function isManualPostWithoutAsGet(input) {
  const policies = manualPoliciesOn(input, "POST");
  return policies.some((policy) => policy.postAsGet !== true);
}
function isAsGetOnGet(input) {
  const policies = manualPoliciesOn(input, "GET");
  return policies.some((policy) => policy.postAsGet === true);
}
function isBankDefaultManual(input) {
  if (input.transport === false) return false;
  return typeof input.transport.redirectPolicy === "object";
}
function hasEmptyAllow(input) {
  const policies = manualPolicies(input);
  return policies.some((policy) => policy.allow.length === 0);
}
function isHopBudgetOutOfRange(policy) {
  const hops = policy.maxHops;
  return !Number.isInteger(hops) || hops < 1 || hops > MAX_REDIRECT_HOPS;
}
function hasHopBudgetOutOfRange(input) {
  const policies = manualPolicies(input);
  return policies.some(isHopBudgetOutOfRange);
}
function isManualWithoutRejectDefault(input) {
  const policies = manualPolicies(input);
  if (policies.length === 0) return false;
  return input.transport === false || input.transport.redirectPolicy !== "reject";
}
var API_DIRECT_TRANSPORT_RULES = [
  {
    message: "steps.response: a document step reads no body extracts, outcome or failIfPresent",
    isBroken: isDocumentReadingBody
  },
  { message: "steps.documentMarker: only on a document step", isBroken: isMarkerOffDocument },
  {
    message: "steps.redirect: manual on a POST step needs postAsGet",
    isBroken: isManualPostWithoutAsGet
  },
  { message: "steps.redirect: postAsGet only on POST steps", isBroken: isAsGetOnGet },
  { message: "transport.redirectPolicy: manual only on GET steps", isBroken: isBankDefaultManual },
  { message: "redirect.allow: must not be empty", isBroken: hasEmptyAllow },
  {
    message: `redirect.maxHops: must be an integer from 1 to ${String(MAX_REDIRECT_HOPS)}`,
    isBroken: hasHopBudgetOutOfRange
  },
  {
    message: "transport.redirectPolicy: must be reject when a step redirects manually",
    isBroken: isManualWithoutRejectDefault
  }
];
var ApiDirectTransportRules_default = API_DIRECT_TRANSPORT_RULES;

// src/Scrapers/Pipeline/Core/Builder/Captures/ApiDirectOptionalExtractRules.ts
function answerSlotNames(step) {
  const maps = [step.extractsToCarry, step.headerExtractsToCarry ?? {}];
  const bodyAndHeaders = maps.flatMap(Object.keys);
  const pages = [step.finalUrlInto, step.formCapture?.into, step.locationCapture?.into];
  const slots = [...bodyAndHeaders, ...captureSlotsOf(step), ...pages];
  return slots.filter((slot) => slot !== void 0);
}
function hasKeptSlotOverlap(step) {
  const optional = Object.entries(step.optionalExtractsToCarry ?? {});
  const slots = answerSlotNames(step);
  return optional.some(
    ([slot, extract]) => extract.keepExisting === true && slots.includes(slot)
  );
}
var API_DIRECT_OPTIONAL_EXTRACT_RULES = [
  {
    message: "steps.optionalExtractsToCarry: keepExisting must not overlap other answer slots",
    isBroken: anyStep(hasKeptSlotOverlap)
  }
];
var ApiDirectOptionalExtractRules_default = API_DIRECT_OPTIONAL_EXTRACT_RULES;

// src/Scrapers/Pipeline/Core/Builder/Validation/ApiDirectContractRules.ts
function hasBadCodePointer(step) {
  return !(step.bankErrorCodePointers ?? []).every(isBodyPointer);
}
function hasBadCodePointerAny(input) {
  return allSteps(input.call).some(hasBadCodePointer);
}
function hasMapWithoutPointers(step) {
  const isMapSet = step.bankErrorTypeByCode !== void 0;
  return isMapSet && (step.bankErrorCodePointers ?? []).length === 0;
}
function hasMapWithoutPointersAny(input) {
  return allSteps(input.call).some(hasMapWithoutPointers);
}
function hasPointersWithoutMap(step) {
  const isPointersSet = step.bankErrorCodePointers !== void 0;
  return isPointersSet && step.bankErrorTypeByCode === void 0;
}
function hasPointersWithoutMapAny(input) {
  return allSteps(input.call).some(hasPointersWithoutMap);
}
function isIdleCodeMap(step) {
  if (step.bankErrorTypeByCode === void 0) return false;
  const pointers = step.failIfPresent ?? [];
  return pointers.length === 0 && step.codec === void 0;
}
function hasIdleCodeMap(input) {
  return allSteps(input.call).some(isIdleCodeMap);
}
var STEP_NAME_PATTERN = /^[A-Z][A-Z0-9]{0,63}$/i;
function hasBadStepName(step) {
  return !STEP_NAME_PATTERN.test(step.name);
}
function hasBadStepNameAny(input) {
  return allSteps(input.call).some(hasBadStepName);
}
function hasBadUrlTag(step) {
  return !isValidWkUrlGroup(step.urlTag);
}
function hasBadUrlTagAny(input) {
  return allSteps(input.call).some(hasBadUrlTag);
}
var API_DIRECT_CONTRACT_RULES = [
  {
    message: "steps.bankErrorCodePointers: each entry must be a JSON pointer",
    isBroken: hasBadCodePointerAny
  },
  {
    message: "steps.bankErrorTypeByCode: needs bankErrorCodePointers",
    isBroken: hasMapWithoutPointersAny
  },
  {
    message: "steps.bankErrorCodePointers: needs bankErrorTypeByCode",
    isBroken: hasPointersWithoutMapAny
  },
  {
    message: "steps.bankErrorTypeByCode: needs failIfPresent or a codec",
    isBroken: hasIdleCodeMap
  },
  {
    message: "steps.name: must be 1-64 letters or digits, starting with a letter",
    isBroken: hasBadStepNameAny
  },
  {
    message: "steps.urlTag: must be dot-separated letters or digits",
    isBroken: hasBadUrlTagAny
  }
];
var ApiDirectContractRules_default = API_DIRECT_CONTRACT_RULES;

// src/Scrapers/Pipeline/Core/Builder/Validation/ApiDirectHttpFailureRules.ts
var CLIENT_ERROR_STATUS = /^4\d\d$/;
var LOGIN_FAILURE_TYPES = /* @__PURE__ */ new Set([
  "INVALID_PASSWORD" /* InvalidPassword */,
  "CHANGE_PASSWORD" /* ChangePassword */,
  "ACCOUNT_BLOCKED" /* AccountBlocked */,
  "INVALID_OTP" /* InvalidOtp */
]);
function isGoodEntry(entry) {
  const [status, type] = entry;
  return CLIENT_ERROR_STATUS.test(status) && LOGIN_FAILURE_TYPES.has(type);
}
function mapsOf(input) {
  const steps = allSteps(input.call);
  return steps.flatMap((step) => step.httpFailureMap ? [step.httpFailureMap] : []);
}
function hasEmptyMap(input) {
  const maps = mapsOf(input);
  return maps.some((map) => Object.keys(map).length === 0);
}
function hasBadEntry(input) {
  const maps = mapsOf(input);
  return maps.some((map) => !Object.entries(map).every(isGoodEntry));
}
var API_DIRECT_HTTP_FAILURE_RULES = [
  { message: "steps.httpFailureMap: must not be empty", isBroken: hasEmptyMap },
  {
    message: "steps.httpFailureMap: must map 4xx statuses to login failure types",
    isBroken: hasBadEntry
  }
];
var ApiDirectHttpFailureRules_default = API_DIRECT_HTTP_FAILURE_RULES;

// src/Scrapers/Pipeline/Core/Builder/Validation/DeviceIdentityRules.ts
var FIELD_NAME = /^[a-z]\w{0,63}$/iu;
function isKnownFormat(format) {
  return Object.hasOwn(DeviceSignatureFormats_default, format);
}
function isBadCredential(input) {
  const config = input.call.deviceIdentity;
  return config !== void 0 && !FIELD_NAME.test(config.credential);
}
function isUnknownFormat(input) {
  const config = input.call.deviceIdentity;
  return config !== void 0 && !isKnownFormat(config.format);
}
function isBadSeedSlot(input) {
  const config = input.call.deviceIdentity;
  return config !== void 0 && !FIELD_NAME.test(config.seedSlot);
}
function isBadScope(input) {
  const config = input.call.deviceIdentity;
  return config !== void 0 && !FIELD_NAME.test(config.scopeField);
}
function isSameField(input) {
  const config = input.call.deviceIdentity;
  return config !== void 0 && config.credential === config.seedSlot;
}
function isSeedNotCarried(input) {
  const config = input.call.deviceIdentity;
  if (config === void 0) return false;
  const warm = input.call.warmStart;
  if (warm?.kind !== "carry-bundle") return true;
  return !warm.slots.includes(config.seedSlot);
}
var API_DIRECT_DEVICE_IDENTITY_RULES = [
  { message: "deviceIdentity.credential: must be a plain field name", isBroken: isBadCredential },
  { message: "deviceIdentity.format: must be a registered format", isBroken: isUnknownFormat },
  { message: "deviceIdentity.seedSlot: must be a plain slot name", isBroken: isBadSeedSlot },
  { message: "deviceIdentity.scopeField: must be a plain field name", isBroken: isBadScope },
  {
    message: "deviceIdentity.seedSlot: must differ from credential",
    isBroken: isSameField
  },
  {
    message: "deviceIdentity.seedSlot: warmStart must carry it",
    isBroken: isSeedNotCarried
  }
];
var DeviceIdentityRules_default = API_DIRECT_DEVICE_IDENTITY_RULES;

// src/Scrapers/Pipeline/Core/Builder/Validation/ApiDirectTailRules.ts
var API_DIRECT_TAIL_RULES = [
  ...DeviceIdentityRules_default,
  ...ApiDirectHttpFailureRules_default
];
var ApiDirectTailRules_default = API_DIRECT_TAIL_RULES;

// src/Scrapers/Pipeline/Core/Builder/Validation/ApiDirectStepRules.ts
function hasEmptySuccessCodes(input) {
  return allSteps(input.call).some((step) => step.outcome?.successCodes.length === 0);
}
function hasCaselessFailureMapCollision(input) {
  return allSteps(input.call).some((step) => {
    if (step.outcome?.caseInsensitive !== true) return false;
    const keys = Object.keys(step.outcome.failureMap).map((key) => key.toLowerCase());
    return new Set(keys).size !== keys.length;
  });
}
var API_DIRECT_OUTCOME_RULES = [
  { message: "outcome.successCodes: must not be empty", isBroken: hasEmptySuccessCodes },
  {
    message: "outcome.failureMap: duplicate keys ignoring case",
    isBroken: hasCaselessFailureMapCollision
  }
];
function hasBadGuard(step) {
  return !(step.failIfPresent ?? []).every(isBodyPointer);
}
function hasBadGuardPointer(input) {
  return allSteps(input.call).some(hasBadGuard);
}
function isIdleErrorType(step) {
  if (step.bankErrorType === void 0) return false;
  const pointers = step.failIfPresent ?? [];
  return pointers.length === 0 && step.codec === void 0;
}
function hasIdleErrorType(input) {
  const steps = allSteps(input.call);
  return steps.some(isIdleErrorType);
}
function hasBadRule(input, isBad) {
  const steps = allSteps(input.call);
  const rules = steps.flatMap((step) => Object.values(step.extractRules ?? {}));
  return rules.some(isBad);
}
function hasStrayRuleKey(step) {
  const slots = Object.keys(step.extractRules ?? {});
  return !slots.every((slot) => isExtractSlot(step, slot));
}
function hasStrayExtractRule(input) {
  const steps = allSteps(input.call);
  return steps.some(hasStrayRuleKey);
}
function isBadPattern(rule) {
  if (rule.pattern === void 0) return false;
  return isBadRegex(rule.pattern);
}
function isUnflatPattern(rule) {
  if (rule.pattern === void 0) return false;
  return !isFlatPattern(rule.pattern);
}
function isBadMaxChars(rule) {
  return rule.maxChars !== void 0 && isBadCharCap(rule.maxChars);
}
function hasEmptyList(rule) {
  return rule.oneOf?.length === 0 || rule.url?.length === 0;
}
function hasEmptyGuard(step) {
  const guard = step.runIf;
  if (guard === void 0) return false;
  return guard.carry.trim() === "" || guard.oneOf.length === 0;
}
function hasEmptyRunIf(input) {
  const steps = allSteps(input.call);
  return steps.some(hasEmptyGuard);
}
function hasBadValuePattern(step) {
  const pattern = step.preHook?.valuePattern;
  if (pattern === void 0) return false;
  return isBadRegex(pattern);
}
function hasBadPreHookPattern(input) {
  const steps = allSteps(input.call);
  return steps.some(hasBadValuePattern);
}
function hasUnflatPreHookPattern(input) {
  const steps = allSteps(input.call);
  return steps.some((step) => {
    const pattern = step.preHook?.valuePattern;
    return pattern !== void 0 && !isFlatPattern(pattern);
  });
}
function anyExtractRule(isBad) {
  return (input) => hasBadRule(input, isBad);
}
var API_DIRECT_STEP_RULES = [
  {
    message: "steps.failIfPresent: each entry must be a JSON pointer",
    isBroken: hasBadGuardPointer
  },
  {
    message: "steps.bankErrorType: needs failIfPresent or a codec",
    isBroken: hasIdleErrorType
  },
  ...ApiDirectContractRules_default,
  {
    message: "steps.extractRules: each key must name a body or header extract",
    isBroken: hasStrayExtractRule
  },
  ...ApiDirectOptionalExtractRules_default,
  {
    message: "steps.extractRules.pattern: must be an anchored regex",
    isBroken: anyExtractRule(isBadPattern)
  },
  {
    message: "steps.extractRules.pattern: must be a flat regex",
    isBroken: anyExtractRule(isUnflatPattern)
  },
  {
    message: "steps.extractRules.maxChars: must be an integer from 1 to 65536",
    isBroken: anyExtractRule(isBadMaxChars)
  },
  {
    message: "steps.extractRules: oneOf and url must not be empty",
    isBroken: anyExtractRule(hasEmptyList)
  },
  {
    message: "steps.runIf: carry and oneOf must not be empty",
    isBroken: hasEmptyRunIf
  },
  {
    message: "steps.preHook.valuePattern: must be an anchored regex",
    isBroken: hasBadPreHookPattern
  },
  {
    message: "steps.preHook.valuePattern: must be a flat regex",
    isBroken: hasUnflatPreHookPattern
  },
  ...ApiDirectTailRules_default
];

// src/Scrapers/Pipeline/Core/Builder/Validation/ApiDirectConfigRules.ts
function hasSessionCookies(input) {
  return input.transport !== false && input.transport.sessionCookies === true;
}
function isPrefixMissing(input) {
  if (input.call.authScheme !== "prefixed") return false;
  return (input.call.authPrefix ?? "").trim().length === 0;
}
function isNoneWithoutCookies(input) {
  return input.call.authScheme === "none" && !hasSessionCookies(input);
}
function isJarDoubled(input) {
  if (!hasSessionCookies(input)) return false;
  const steps = allSteps(input.call);
  return steps.some((step) => step.cookieJar === true);
}
function isJwtWarmWithoutClaims(input) {
  const warm = input.call.warmStart;
  if (warm === void 0) return false;
  const validation = warm.validation ?? "jwt";
  return validation === "jwt" && input.call.jwtClaims === void 0;
}
function isBankCallWarmWithoutStep(input) {
  const warm = input.call.warmStart;
  if (warm?.validation !== "bank-call") return false;
  const index = warm.fromStepIndex;
  const isStep = Number.isInteger(index) && index >= 0 && index < input.call.steps.length;
  return !isStep;
}
function isWarmFromFirstStep(input) {
  const warm = input.call.warmStart;
  if (warm === void 0) return false;
  return warm.fromStepIndex < 1;
}
function isWarmOffStepBoundary(input) {
  const warm = input.call.warmStart;
  if (warm === void 0) return false;
  const index = warm.fromStepIndex;
  return !Number.isInteger(index) || index > input.call.steps.length;
}
function isBankCallCheckGuarded(input) {
  const warm = input.call.warmStart;
  if (warm?.validation !== "bank-call") return false;
  const entry = warm.fromStepIndex;
  return input.call.steps.some(
    (step, index) => index === entry && step.runIf !== void 0
  );
}
function isBlank(text) {
  return text.trim().length === 0;
}
function isBoundProviderBlank(input) {
  const bound = boundWarmOf(input.call);
  return bound !== false && isBlank(bound.provider);
}
function isJarAccountFieldBlank(input) {
  const jar = cookieJarWarmOf(input.call);
  return jar !== false && isBlank(jar.accountField);
}
function isBoundCeilingOutOfRange(input) {
  const bound = boundWarmOf(input.call);
  if (bound === false) return false;
  const max = bound.maxTokenChars;
  return !Number.isInteger(max) || max < 1 || max > MAX_ACCESS_TOKEN_CHARS;
}
function isJarWarmWithoutDomains(input) {
  if (cookieJarWarmOf(input.call) === false) return false;
  return !hasCookieDomains(input);
}
var API_DIRECT_RULES = [
  { message: "authPrefix: required when authScheme is prefixed", isBroken: isPrefixMissing },
  {
    message: "transport.sessionCookies: required when authScheme is none",
    isBroken: isNoneWithoutCookies
  },
  {
    message: "steps.cookieJar: not allowed with transport.sessionCookies",
    isBroken: isJarDoubled
  },
  ...API_DIRECT_OUTCOME_RULES,
  {
    message: "jwtClaims: required when warmStart.validation is jwt",
    isBroken: isJwtWarmWithoutClaims
  },
  {
    message: "warmStart.fromStepIndex: must name a step when validation is bank-call",
    isBroken: isBankCallWarmWithoutStep
  },
  {
    message: "warmStart.fromStepIndex: must start after the first step",
    isBroken: isWarmFromFirstStep
  },
  {
    message: "warmStart.fromStepIndex: must be a whole number up to the step count",
    isBroken: isWarmOffStepBoundary
  },
  {
    message: "warmStart.fromStepIndex: a bank-call check step must not have runIf",
    isBroken: isBankCallCheckGuarded
  },
  { message: "warmStart.provider: must not be blank", isBroken: isBoundProviderBlank },
  { message: "warmStart.accountField: must not be blank", isBroken: isJarAccountFieldBlank },
  {
    message: "warmStart.maxTokenChars: must be an integer from 1 to 16384",
    isBroken: isBoundCeilingOutOfRange
  },
  {
    message: "warmStart.kind: cookie-jar not allowed without transport.cookieDomains",
    isBroken: isJarWarmWithoutDomains
  },
  ...API_DIRECT_WARM_BUNDLE_RULES,
  ...ApiDirectTransportRules_default,
  ...ApiDirectFormRules_default,
  ...ApiDirectSealRules_default,
  ...API_DIRECT_STEP_RULES,
  ...ApiDirectTextRules_default,
  ...ApiDirectGenerateRules_default,
  ...ApiDirectClientCertRules_default,
  ...ApiDirectSessionRules_default,
  ...API_DIRECT_NATIVE_RULES
];
function validateApiDirectConfig(input) {
  const broken = API_DIRECT_RULES.find((rule) => rule.isBroken(input));
  if (broken === void 0) return succeed(true);
  return fail("GENERIC" /* Generic */, broken.message);
}

// src/Scrapers/Pipeline/Core/Builder/PipelineBuilderValidation.ts
function assertRequiredFields(fields) {
  const checks = [
    [!!fields.error, fields.error || ""],
    [fields.options === false, "PipelineBuilder: withOptions() is required"],
    [fields.loginMode === "none", "PipelineBuilder: a login mode is required"]
  ];
  const failed = checks.find(([isErr]) => isErr);
  if (failed) return fail("GENERIC" /* Generic */, failed[1]);
  return succeed(true);
}
function transportOf(options) {
  const bank = resolvePipelineBankConfig(options.companyId);
  if (bank === false) return false;
  return bank.transport ?? false;
}
function isNodeTls2(transport) {
  if (transport === false) return false;
  const hasStaticTls = transport.requiresClientCert === true || transport.tlsProfile !== void 0;
  return hasStaticTls || transport.clientCert !== void 0;
}
function checkNodeTlsFields(transport) {
  if (!isNodeTls2(transport)) return succeed(true);
  const field = NATIVE_TRANSPORT_FIELDS.find((name) => transport[name] !== void 0);
  if (field === void 0) return succeed(true);
  const message = `transport.${field}: not allowed without transport.nativeFetch`;
  return fail("GENERIC" /* Generic */, message);
}
function checkApiDirectFields(fields, transport) {
  if (fields.apiDirectConfig === false) return succeed(true);
  return validateApiDirectConfig({ call: fields.apiDirectConfig, transport });
}
function validateBuilderFields(fields, options) {
  const required = assertRequiredFields(fields);
  if (!required.success) return required;
  const transport = transportOf(options);
  const nodeTls = checkNodeTlsFields(transport);
  if (!nodeTls.success) return nodeTls;
  return checkApiDirectFields(fields, transport);
}
function toBuilderState(fields) {
  return { ...fields };
}

// src/Scrapers/Pipeline/Core/Builder/PipelineBuilderHelpers.ts
function credentialPolicyOf(fields) {
  if (fields.apiDirectConfig === false) return false;
  return { requiredCreds: fields.apiDirectConfig.requiredCreds };
}
function baseDescriptor(fields, options) {
  const state = toBuilderState(fields);
  const phases = assemblePhases(state);
  const policy = credentialPolicyOf(fields);
  if (policy === false) return { options, phases };
  return { options, phases, credentialPolicy: policy };
}
function assembleDescriptor(fields, options) {
  const descriptor = baseDescriptor(fields, options);
  if (fields.enrichCredentials === void 0) return descriptor;
  return { ...descriptor, enrichCredentials: fields.enrichCredentials };
}
function buildDescriptor(fields, options) {
  const validation = validateBuilderFields(fields, options);
  if (!validation.success) return validation;
  const descriptor = assembleDescriptor(fields, options);
  return succeed(descriptor);
}
var PipelineBuilderHelpers_default = buildDescriptor;

// src/Scrapers/Pipeline/Core/Builder/PipelineBuilderSetters.ts
var EMPTY_STATE_DEFAULTS = {
  apiDirectScrape: false,
  apiDirectConfig: false
};
function createEmptyState() {
  return { options: false, loginMode: "none", error: "", ...EMPTY_STATE_DEFAULTS };
}
function assertNoLoginMode(state) {
  if (state.loginMode !== "none") {
    state.error = "PipelineBuilder: login mode already set";
    return false;
  }
  return true;
}
function setApiDirectConfig(state, config) {
  assertNoLoginMode(state);
  state.loginMode = "apiDirectConfig";
  state.apiDirectConfig = config;
  return true;
}
function setApiDirectScrape(state, shape) {
  state.apiDirectScrape = shape;
  return true;
}
function bindBankTextRule(shape, config) {
  return { ...shape, omitBankText: config.omitBankText !== false };
}
function snapshotFields(state) {
  return { ...state };
}

// src/Scrapers/Pipeline/Core/Builder/PipelineBuilder.ts
var PipelineBuilder = class {
  _s = createEmptyState();
  /**
   * Set scraper options.
   * @param options - Scraper options.
   * @returns This builder.
   */
  withOptions(options) {
    this._s.options = options;
    return this;
  }
  /**
   * Wire the full API-direct bank flow in one call — replaces
   * LOGIN+OTP with a config-driven API-DIRECT-CALL phase AND binds
   * the post-login SHAPE to the API-DIRECT-SCRAPE phase. The two
   * are coupled (one cannot run without the other for an API-direct
   * bank), so they share a single builder entry — one source of
   * truth, no risk of forgetting to wire the scrape after wiring
   * the login.
   *
   * Generic in `<TAcct, TCursor>` so bank-specific shape literals
   * (e.g. `IApiDirectScrapeShape<IPepperAcct, number>`) flow
   * through without contravariance errors at the builder boundary.
   * The login config's `omitBankText` is carried onto the shape.
   *
   * @param config - Bank IApiDirectCallConfig literal (login path).
   * @param shape - Bank IApiDirectScrapeShape literal (scrape path).
   * @returns This builder.
   */
  withApiDirect(config, shape) {
    setApiDirectConfig(this._s, config);
    const scrape = shape;
    const bound = bindBankTextRule(scrape, config);
    setApiDirectScrape(this._s, bound);
    return this.withDeviceIdentity(config);
  }
  /**
   * Attach the generic pre-login credential enricher (device identity, etc.).
   * @param enricher - Hook that fills credentials before the first phase.
   * @returns This builder.
   */
  withCredentialEnricher(enricher) {
    this._s.enrichCredentials = enricher;
    return this;
  }
  /**
   * Build the pipeline descriptor.
   * @returns The assembled descriptor.
   */
  build() {
    const fields = snapshotFields(this._s);
    const opts = this._s.options;
    return PipelineBuilderHelpers_default(fields, opts);
  }
  /**
   * Attach the generic device-identity enricher when the bank declares one.
   * @param config - Bank api-direct config.
   * @returns This builder.
   */
  withDeviceIdentity(config) {
    const enricher = deviceIdentityEnricherOf(config.deviceIdentity, config.warmStart);
    if (!enricher.has) return this;
    return this.withCredentialEnricher(enricher.value);
  }
};
var PipelineBuilder_default = PipelineBuilder;

// src/Scrapers/Pipeline/Core/Builder/PipelineBuilderFactory.ts
function createPipelineBuilder() {
  return Reflect.construct(PipelineBuilder_default, []);
}
var PipelineBuilderFactory_default = createPipelineBuilder;

// src/Scrapers/Pipeline/Banks/PipelineTableBuilder.ts
function bankEntry(config, shape, gate) {
  return { config, shape, gate };
}
function gateVerdict(entry, options) {
  const gate = entry.gate;
  return gate === void 0 ? false : gate(options);
}
function buildDescriptor2(entry, options) {
  return PipelineBuilderFactory_default().withOptions(options).withApiDirect(entry.config, entry.shape).build();
}
function buildPipelineFromEntry(entry, options) {
  const verdict = gateVerdict(entry, options);
  if (verdict !== false && !verdict.success) return verdict;
  return buildDescriptor2(entry, options);
}
function pipelineFactoryOf(entry) {
  return (options) => buildPipelineFromEntry(entry, options);
}

// src/Scrapers/Pipeline/Banks/BankPipelineTableA.ts
var BANK_PIPELINE_TABLE_A = {
  ["amex" /* Amex */]: bankEntry(AMEX_API_DIRECT_CALL, AmexShape_default),
  ["beinleumi" /* Beinleumi */]: bankEntry(BEINLEUMI_API_DIRECT_CALL, BeinleumiShape_default),
  ["discount" /* Discount */]: bankEntry(DISCOUNT_API_DIRECT_CALL, DiscountShape_default),
  ["hapoalim" /* Hapoalim */]: bankEntry(HAPOALIM_API_DIRECT_CALL, HapoalimShape_default),
  ["isracard" /* Isracard */]: bankEntry(ISRACARD_API_DIRECT_CALL, IsracardShape_default)
};
var BankPipelineTableA_default = BANK_PIPELINE_TABLE_A;

// src/Scrapers/Pipeline/Phases/ApiDirectScrape/ResultGuardPolicy.ts
var INCOMPLETE_DEFAULT = "scrape financial evidence is incomplete";
var LOSS_DEFAULT = "scrape observed transaction loss";
var DEGRADED_EMPTY_DEFAULT = "scrape returned no transactions while the balance fell back";
function isIncomplete(summary) {
  return summary.balanceDegraded || summary.observedCaveats === void 0;
}
function isDegradedEmpty(summary) {
  return summary.accountCount >= 1 && summary.totalTxns === 0 && summary.balanceDegraded;
}
function hasLoss(summary, lossCaveats) {
  const observed = summary.observedCaveats;
  if (observed === void 0) return false;
  return lossCaveats.some((caveat) => observed.includes(caveat));
}
function incompleteFailure(summary, policy) {
  if (policy.requireCompleteEvidence !== true || !isIncomplete(summary)) return false;
  return fail("GENERIC" /* Generic */, policy.incompleteMessage ?? INCOMPLETE_DEFAULT);
}
function lossFailure(summary, policy) {
  const { lossCaveats } = policy;
  if (lossCaveats === void 0 || !hasLoss(summary, lossCaveats)) return false;
  return fail("GENERIC" /* Generic */, policy.lossMessage ?? LOSS_DEFAULT);
}
function degradedEmptyFailure(summary, policy) {
  if (policy.failOnDegradedEmpty !== true || !isDegradedEmpty(summary)) return false;
  return fail("GENERIC" /* Generic */, policy.degradedEmptyMessage ?? DEGRADED_EMPTY_DEFAULT);
}
function firstFailure(summary, policy) {
  const incomplete = incompleteFailure(summary, policy);
  if (incomplete !== false) return incomplete;
  const loss = lossFailure(summary, policy);
  if (loss !== false) return loss;
  return degradedEmptyFailure(summary, policy);
}
function resultGuardFromPolicy(policy) {
  return (summary) => {
    const failure = firstFailure(summary, policy);
    return failure === false ? succeed(void 0) : failure;
  };
}
var ResultGuardPolicy_default = resultGuardFromPolicy;

// src/Scrapers/Pipeline/Banks/Leumi/scrape/LeumiFinancialValidation.ts
var COMPLETE_ISO_DATE = /^(?:\d{4}-\d{2}-\d{2}|\d{8})(?:T|$)/;
var CONTROL_CHARACTERS = new RegExp("\\p{Cc}", "u");
function isRecord9(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isAccountIndex(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function validAccount(value) {
  if (!isRecord9(value)) return false;
  const index = Reflect.get(value, "AccountIndex");
  const display = Reflect.get(value, "MaskedNumber");
  return isAccountIndex(index) && typeof display === "string" && display.trim().length > 0;
}
function validAccounts(accounts) {
  if (!accounts.every(validAccount)) return false;
  return ["AccountIndex", "MaskedNumber"].every((field) => {
    const values = accounts.map((account) => account[field]);
    return new Set(values).size === accounts.length;
  });
}
function finiteAmount(value) {
  if (typeof value !== "string" && typeof value !== "number") return false;
  const parsed = coerceNumber(value, Number.NaN);
  return Number.isFinite(parsed);
}
function validMappedAmounts(value, amount) {
  const original = findFieldValue(value, ScrapeFieldMappings_default.originalAmount);
  if (original !== matchFieldInRecord(value, ScrapeFieldMappings_default.originalAmount)) return false;
  if (original !== false && !finiteAmount(original)) return false;
  const charged = coerceNumber(amount, Number.NaN);
  const initial = coerceNumber(original, charged);
  const signed = TxnSign_default({ raw: value, amount: charged, original: initial, isCard: false });
  return signed.amtNum === charged && signed.origNum === initial;
}
function validTransactionAmount(value) {
  if (!isRecord9(value) || !Object.hasOwn(value, "Amount")) return false;
  if (!finiteAmount(value.Amount)) return false;
  if (findFieldValue(value, ScrapeFieldMappings_default.amount) !== value.Amount) return false;
  return validMappedAmounts(value, value.Amount);
}
function usableIdentifier(value) {
  if (typeof value === "number") return Number.isSafeInteger(value) && value !== 0;
  if (typeof value !== "string") return false;
  return value.trim() !== "" && value.trim() !== "0" && !CONTROL_CHARACTERS.test(value);
}
function sourceIdentifier(value) {
  if (Object.hasOwn(value, "FITID") && usableIdentifier(value.FITID)) return value.FITID;
  return Object.hasOwn(value, "ReferenceNumberLong") ? value.ReferenceNumberLong : void 0;
}
function normalizeTransactionIdentifier(value) {
  if (usableIdentifier(value.FITID) || !Object.hasOwn(value, "FITID")) return value;
  const normalized = { ...value };
  Reflect.deleteProperty(normalized, "FITID");
  return normalized;
}
function validSourceDate(value) {
  if (!Object.hasOwn(value, "DateUTC") || typeof value.DateUTC !== "string") return false;
  if (!COMPLETE_ISO_DATE.test(value.DateUTC)) return false;
  if (!bankMomentOfInstant(value.DateUTC, true).isValid()) return false;
  const day = value.DateUTC.slice(0, value.DateUTC[4] === "-" ? 10 : 8);
  if (parseAutoDate(day) === "") return false;
  return findFieldValue(value, ScrapeFieldMappings_default.date) === value.DateUTC;
}
function validTransactionSource(value) {
  if (!isRecord9(value) || !validSourceDate(value)) return false;
  const identifier = sourceIdentifier(value);
  if (!usableIdentifier(identifier)) return false;
  const normalized = normalizeTransactionIdentifier(value);
  return findFieldValue(normalized, ScrapeFieldMappings_default.identifier) === identifier;
}

// src/Scrapers/Pipeline/Banks/Leumi/scrape/LeumiResponseGuard.ts
var LOSS_CAVEATS = [
  "declaredRowShortfall",
  "extractionShortfall",
  "mappingRejectedRows"
];
function isRecord10(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function validCustomer(inner) {
  const accounts = inner.AccountsItems;
  return Array.isArray(accounts) && accounts.length > 0 && validAccounts(accounts);
}
function validStatus(inner) {
  return isRecord10(inner.SOStatus) && inner.SOStatus.Status === true;
}
function validBalance(inner) {
  const balance = inner.BalanceDisplay;
  return validStatus(inner) && typeof balance === "number" && Number.isFinite(balance);
}
function validTransactions(inner) {
  if (!validStatus(inner)) return false;
  const rows = inner.HistoryTransactionsItems;
  if (rows === null) return true;
  return Array.isArray(rows) && rows.every(validTransactionAmount) && rows.every(validTransactionSource);
}
function invalidBody() {
  return fail("GENERIC" /* Generic */, "Leumi WCF response failed validation");
}
function parseInner(body) {
  if (!isRecord10(body)) return invalidBody();
  if (body.ProcessRequestResult !== 0 || typeof body.jsonResp !== "string") return invalidBody();
  try {
    const parsed = JSON.parse(body.jsonResp);
    return isRecord10(parsed) ? succeed(parsed) : invalidBody();
  } catch {
    return invalidBody();
  }
}
function bodyCheck(validate2, operation) {
  return (body) => {
    const inner = parseInner(body);
    if (!isOk(inner) || !validate2(inner.value)) {
      return fail("GENERIC" /* Generic */, `Leumi ${operation} WCF response failed validation`);
    }
    return succeed(body);
  };
}
var LEUMI_BODY_CHECKS = {
  customer: bodyCheck(validCustomer, "customer"),
  balance: bodyCheck(validBalance, "balance"),
  txns: bodyCheck(validTransactions, "transactions")
};
var LEUMI_POLICY = ResultGuardPolicy_default({
  requireCompleteEvidence: true,
  incompleteMessage: "Leumi financial evidence is incomplete",
  lossCaveats: LOSS_CAVEATS,
  lossMessage: "Leumi scrape observed transaction loss"
});
function leumiResultGuard(summary) {
  return LEUMI_POLICY(summary);
}

// src/Scrapers/Pipeline/Banks/Leumi/scrape/LeumiShapeEnvelope.ts
var LEUMI_BROKER = "https://hb2.bankleumi.co.il/ChannelWCF/Broker.svc/ProcessRequest";
var WCF_VERSION = "Infra_V2.0";
var SCRAPE_LABEL = "LeumiScrape";
function leumiBrokerUrl(module) {
  return literalUrl(`${LEUMI_BROKER}?moduleName=${module}`);
}
function sessionIdOf(ctx) {
  const proc = ApiMediatorAccessor_default(ctx, SCRAPE_LABEL);
  if (!isOk(proc)) return "";
  const raw = proc.value.getSessionContext().sessionToken;
  return typeof raw === "string" ? raw : "";
}
function sessionHeader(ctx) {
  return { SessionID: sessionIdOf(ctx), FIID: "Leumi" };
}
function wcfEnvelope(module, inner) {
  return { moduleName: module, reqObj: JSON.stringify(inner), version: WCF_VERSION };
}
function narrowRecord(parsed) {
  if (typeof parsed !== "object" || parsed === null) return {};
  return parsed;
}
function safeParse(raw) {
  try {
    const parsed = JSON.parse(raw);
    return narrowRecord(parsed);
  } catch {
    return {};
  }
}
function parseJsonResp(body) {
  const raw = body.jsonResp;
  if (typeof raw !== "string") return {};
  return safeParse(raw);
}

// src/Scrapers/Pipeline/Banks/Leumi/scrape/LeumiShapeUcSo27.ts
var UC_SO_27_MODULE = "UC_SO_27_GetBusinessAccountTrx";
var UC_SO_27_BASE = {
  StateName: "BusinessAccountTrx",
  ModuleName: UC_SO_27_MODULE,
  OperationsNumber: "40",
  Amount: 0,
  AmountType1: 0,
  AmountType2: 0,
  TrxType: "1",
  ReferenceNumber: "0",
  BeneficiaryName: "0",
  BeneficiaryBankCode: "0",
  BeneficiaryBranch: "0",
  BeneficiaryAccountNumber: "0",
  InvoiceNumber: "0"
};
function variantFields(variant) {
  return {
    RequestType: variant.requestType,
    FromDateUTC: variant.fromDateUtc,
    ToDateUTC: variant.toDateUtc,
    PeriodType: variant.periodType
  };
}
function ucSo27Inner(accountIndex, ctx, variant) {
  const header = sessionHeader(ctx);
  const fields = variantFields(variant);
  return { ...UC_SO_27_BASE, SessionHeader: header, ...fields, AccountIndex: accountIndex };
}
function ucSo27Vars(accountIndex, ctx, variant) {
  const inner = ucSo27Inner(accountIndex, ctx, variant);
  return wcfEnvelope(UC_SO_27_MODULE, inner);
}

// src/Scrapers/Pipeline/Banks/Leumi/scrape/LeumiShapeHelpers.ts
var GET_ACCOUNTS_MODULE = "UC_SO_GetAccounts";
var LEUMI_ACCOUNT_TYPES = "CHECKING,FOREIGNACCOUNT,FOREIGNCD,FOREIGNLOAN,SECURITIES,PROVIDENTANDSTUDYFUNDS,SAVING,MORTGAGE,CREDITCARD,CD,LOAN,OTHERCREDITCARD,CASHCARD,DEBITCARD";
var BALANCE_VARIANT = {
  requestType: "",
  fromDateUtc: "",
  toDateUtc: "",
  periodType: "0"
};
var GET_ACCOUNTS_TAIL = {
  ComboMethod: "false",
  RequestedAccountTypes: LEUMI_ACCOUNT_TYPES,
  ExtAccountPermissions: "General",
  AccountSegments: ""
};
function getAccountsInner(ctx) {
  const header = sessionHeader(ctx);
  return {
    StateName: "HPSummary",
    ModuleName: GET_ACCOUNTS_MODULE,
    SessionHeader: header,
    ...GET_ACCOUNTS_TAIL
  };
}
function customerVars(ctx) {
  const inner = getAccountsInner(ctx);
  return wcfEnvelope(GET_ACCOUNTS_MODULE, inner);
}
function toAcct4(item) {
  const accountIndex = item.AccountIndex ?? 0;
  return { accountIndex, displayNumber: item.MaskedNumber ?? "" };
}
function extractAccounts4(args) {
  const resp = parseJsonResp(args.body);
  const rows = resp.AccountsItems ?? [];
  return rows.map(toAcct4);
}
function accountNumberOf5(acct) {
  return acct.displayNumber;
}
function balanceVars2(acct, ctx) {
  return ucSo27Vars(acct.accountIndex, ctx, BALANCE_VARIANT);
}
function balanceExtract4(body) {
  const resp = parseJsonResp(body);
  return resp.BalanceDisplay ?? 0;
}

// src/Scrapers/Pipeline/Banks/Leumi/scrape/LeumiShapeTxns.ts
function normalizeTransactionDate(row) {
  if (typeof row.DateUTC !== "string") return row;
  const date = bankMomentOfInstant(row.DateUTC, true);
  const field = matchField(row, ScrapeFieldMappings_default.date);
  if (!date.isValid() || !isOk(field)) return row;
  const instant = date.toISOString();
  return { ...row, DateUTC: instant, [field.value.originalKey]: instant };
}
function startDateOf(ctx) {
  return ctx.options.startDate.toUTCString();
}
function txnVariant(ctx) {
  return {
    requestType: "OpersB",
    fromDateUtc: startDateOf(ctx),
    toDateUtc: ScrapeWindowEnd_default(ctx).toUTCString(),
    periodType: "3"
  };
}
function txnsVars5(acct, _cursor, ctx) {
  const variant = txnVariant(ctx);
  return ucSo27Vars(acct.accountIndex, ctx, variant);
}
function txnsExtractPage5(args) {
  const resp = parseJsonResp(args.body);
  const rows = resp.HistoryTransactionsItems ?? [];
  const identified = rows.map(normalizeTransactionIdentifier);
  return { items: identified.map(normalizeTransactionDate), nextCursor: false };
}

// src/Scrapers/Pipeline/Banks/Leumi/scrape/LeumiShape.ts
var WCF_JSON_HEADERS = {
  "content-type": "application/json",
  accept: "application/json"
};
var LEUMI_SHAPE = {
  stepName: "LeumiScrape",
  isCardIssuer: false,
  accountNumberOf: accountNumberOf5,
  checkBodyByOperation: LEUMI_BODY_CHECKS,
  resultGuard: leumiResultGuard,
  customer: {
    buildVars: customerVars,
    extractAccounts: extractAccounts4,
    urlTag: leumiBrokerUrl(GET_ACCOUNTS_MODULE),
    method: "POST",
    extraHeaders: WCF_JSON_HEADERS
  },
  balance: {
    buildVars: balanceVars2,
    extract: balanceExtract4,
    urlTag: leumiBrokerUrl(UC_SO_27_MODULE),
    method: "POST",
    extraHeaders: WCF_JSON_HEADERS
  },
  transactions: {
    buildVars: txnsVars5,
    extractPage: txnsExtractPage5,
    windowNarrowing: "windowEnd",
    urlTag: leumiBrokerUrl(UC_SO_27_MODULE),
    method: "POST",
    extraHeaders: WCF_JSON_HEADERS
  }
};
var LeumiShape_default = LEUMI_SHAPE;

// src/Scrapers/Pipeline/Banks/Massad/scrape/MassadShape.ts
var MASSAD_SHAPE = FibiGroupShape_default({
  brand: MASSAD_BRAND,
  stepName: "MassadScrape",
  windowNarrowing: "windowEnd"
});
var MassadShape_default = MASSAD_SHAPE;

// src/Scrapers/Pipeline/Banks/Max/scrape/MaxShapeExtract.ts
function allRows(resp) {
  return resp.result?.transactions ?? [];
}
function matchesCard(row, last4) {
  const rowCard = typeof row.shortCardNumber === "string" ? row.shortCardNumber : "";
  return rowCard === last4;
}
var OWNS_MAX_ROW = (row, card) => matchesCard(row, card.last4);
function filterMaxRows(body, last4) {
  const resp = body;
  const rows = allRows(resp);
  return rows.filter((r) => matchesCard(r, last4));
}
var MaxShapeExtract_default = filterMaxRows;

// src/Scrapers/Pipeline/Registry/WK/BalanceResolveWK.ts
var ILS_CURRENCY_CODE = 376;
var BalanceResolveWK_default = ILS_CURRENCY_CODE;

// src/Scrapers/Pipeline/Banks/Max/scrape/MaxShapeBalance.ts
var NO_CYCLE_DEBIT = 0;
function cycleRows(card) {
  const rows = card.CycleSummary;
  return Array.isArray(rows) ? rows : [];
}
function isIlsRow(row) {
  if (typeof row !== "object" || row === null) return false;
  const record = row;
  return record.Currency === BalanceResolveWK_default;
}
function ilsCycleDebit(card) {
  const rows = cycleRows(card);
  const ils = rows.find(isIlsRow);
  const total = ils?.TotalDebitSum;
  if (typeof total !== "number" || !Number.isFinite(total)) return NO_CYCLE_DEBIT;
  return total;
}

// src/Scrapers/Pipeline/Banks/Max/scrape/MaxShapeHelpers.ts
var MAX_API = `${MAX_ORIGIN}/api/registered`;
function sidOf(ctx) {
  if (!isSome(ctx.apiMediator)) return "";
  const session = ctx.apiMediator.value.getSessionContext();
  const sid = session.flowId;
  return typeof sid === "string" ? sid : "";
}
function maxHeaders(ctx) {
  const sid = sidOf(ctx);
  return { ...MAX_STATIC_HEADERS, sid, cid: randomUUID() };
}
function noVars4() {
  return {};
}
function customerUrl4() {
  return literalUrl(`${MAX_API}/getHomePageData?disableDefaultSpinnerBehavior=true`);
}
function toCard2(c) {
  return { last4: c.Last4Digits ?? "", cycleDebit: ilsCycleDebit(c) };
}
function extractCards(args) {
  const resp = args.body;
  const cards = resp.Result?.UserCards?.Cards ?? [];
  return cards.map(toCard2);
}
function accountNumberOf6(card) {
  return card.last4;
}

// src/Scrapers/Pipeline/Banks/Max/scrape/MaxShapeTxns.ts
var MAX_FILTER_DATA = {
  userIndex: -1,
  cardIndex: -1,
  monthView: true,
  date: "{date}",
  dates: { startDate: "0", endDate: "0" },
  bankAccount: { bankAccountIndex: -1, cards: null }
};
function filterDataParam(m) {
  const year = m.year();
  const month = m.month() + 1;
  const dateStr = `${String(year)}-${String(month)}-01`;
  const json = JSON.stringify(MAX_FILTER_DATA).replace("{date}", dateStr);
  return encodeURIComponent(json);
}
function txnsBase(filter) {
  const path5 = `${MAX_API}/transactionDetails/getTransactionsAndGraphs`;
  return `${path5}?filterData=${filter}&firstCallCardIndex=-1`;
}
function monthFilterParam(cursor, ctx) {
  const offset = offsetOf(cursor);
  const month = monthAt(ctx, offset);
  return filterDataParam(month);
}
function txnsUrl4(_acct, cursor, ctx) {
  const filter = monthFilterParam(cursor, ctx);
  const url = txnsBase(filter);
  return literalUrl(url);
}
function txnsExtractPage6(args) {
  const rows = MaxShapeExtract_default(args.body, args.acct.last4);
  const offset = offsetOf(args.cursor);
  const ceiling = lastOffset(args.ctx);
  const nextCursor = nextCursorOf(offset, ceiling);
  return { items: rows, nextCursor };
}

// src/Scrapers/Pipeline/Banks/Max/scrape/MaxShape.ts
function cardCycleBalance(_body, card) {
  return card.cycleDebit;
}
var MAX_SHAPE = {
  stepName: "MaxScrape",
  accountNumberOf: accountNumberOf6,
  // A card issuer: charges arrive positive and the mapper flips them.
  isCardIssuer: true,
  customer: {
    buildVars: noVars4,
    extractAccounts: extractCards,
    urlTag: customerUrl4,
    method: "GET",
    extraHeaders: maxHeaders
  },
  balance: {
    buildVars: noVars4,
    extract: cardCycleBalance,
    skipFetch: true
  },
  transactions: {
    buildVars: noVars4,
    extractPage: txnsExtractPage6,
    validatePlan: validateCardIssuerPlan,
    auditOwnsRow: OWNS_MAX_ROW,
    windowNarrowing: "periodEnumeration",
    urlTag: txnsUrl4,
    method: "GET",
    extraHeaders: maxHeaders
  }
};
var MaxShape_default = MAX_SHAPE;

// src/Scrapers/Pipeline/Banks/Mercantile/scrape/MercantileShape.ts
var MERCANTILE_SHAPE = TelebankGroupShape_default({
  stepName: "MercantileScrape",
  windowNarrowing: "lowerBoundOnly"
});
var MercantileShape_default = MERCANTILE_SHAPE;

// src/Scrapers/Pipeline/Banks/BankPipelineTableB.ts
var BANK_PIPELINE_TABLE_B = {
  ["leumi" /* Leumi */]: bankEntry(LEUMI_API_DIRECT_CALL, LeumiShape_default),
  ["massad" /* Massad */]: bankEntry(MASSAD_API_DIRECT_CALL, MassadShape_default),
  ["max" /* Max */]: bankEntry(MAX_API_DIRECT_CALL, MaxShape_default),
  ["mercantile" /* Mercantile */]: bankEntry(MERCANTILE_API_DIRECT_CALL, MercantileShape_default)
};
var BankPipelineTableB_default = BANK_PIPELINE_TABLE_B;

// src/Scrapers/Pipeline/Registry/WK/QueriesWK.ts
var WK_QUERIES = /* @__PURE__ */ new Map();
var isFrozen2 = false;
function ensureFrozen2() {
  isFrozen2 = true;
  return true;
}
function bankMapFor2(operation) {
  const existing = WK_QUERIES.get(operation);
  if (existing) return existing;
  const created = /* @__PURE__ */ new Map();
  WK_QUERIES.set(operation, created);
  return created;
}
function assertWritable(operation, bankHint) {
  if (isFrozen2) {
    throw new ScraperError(`WK query registry is frozen; refused ${operation}/${bankHint}`);
  }
  return true;
}
function registerWkQuery(operation, bankHint, query) {
  assertWritable(operation, bankHint);
  const inner = bankMapFor2(operation);
  inner.set(bankHint, query);
  return true;
}
function resolveWkQuery(operation, bankHint) {
  ensureFrozen2();
  const inner = WK_QUERIES.get(operation);
  const hit = inner?.get(bankHint);
  if (!hit) return fail("GENERIC" /* Generic */, `unknown WK query: ${operation}/${bankHint}`);
  return succeed(hit);
}

// src/Scrapers/Pipeline/Banks/OneZero/graphql/OneZeroFragmentsMovements.ts
var LOAN_DETAILS = `
fragment LoanDetailsData on LoanDetails {
  __typename
  ... on FullPrePayment {
    loanDescriptionKey
  }
  ... on Initiate {
    loanDescriptionKey
  }
  ... on MonthlyPayment {
    loanDescriptionKey
    loanPaymentNumber
    loanTotalPaymentsCount
  }
  ... on PartialPrePayment {
    loanDescriptionKey
  }
}`;
var MANDATE_DETAILS = `
fragment MandateDetailsData on MandateDetails {
  __typename
  ... on MandatePayment {
    mandateDescriptionKey
  }
  ... on MandateReturnPayment {
    mandateDescriptionKey
  }
}`;
var SAVINGS_DETAILS = `
fragment SavingsDetailsData on SavingsDetails {
  __typename
  ... on FullSavingsWithdrawal {
    savingsDescriptionKey
  }
  ... on MonthlySavingsDeposit {
    savingsDepositNumber
    savingsDescriptionKey
    savingsTotalDepositCount
  }
  ... on PartialSavingsWithdrawal {
    savingsDescriptionKey
  }
  ... on SavingsClosing {
    savingsDescriptionKey
  }
  ... on SavingsDeposit {
    savingsDescriptionKey
  }
  ... on SavingsInterest {
    savingsDescriptionKey
  }
  ... on SavingsPenalty {
    savingsDescriptionKey
  }
  ... on SavingsTax {
    savingsDescriptionKey
  }
}`;
var SUBSCRIPTION_DETAILS = `
fragment SubscriptionDetailsData on SubscriptionDetails {
  __typename
  ... on SubscriptionPayment {
    subscriptionDescriptionKey
  }
  ... on SubscriptionReturnPayment {
    subscriptionDescriptionKey
  }
}`;
var MOVEMENT_AND_PAGINATION = `
fragment MovementFragment on Movement {
  __typename
  accountId
  bankCurrencyAmount
  bookingDate
  conversionRate
  creditDebit
  description
  isReversed
  linkTransaction { __typename ...TransactionFragment }
  movementAmount
  movementCurrency
  movementId
  movementReversedId
  movementTimestamp
  movementType
  portfolioId
  runningBalance
  transaction { __typename ...TransactionFragment }
  valueDate
}
fragment PaginationFragment on Pagination {
  __typename
  cursor
  hasMore
}
fragment MovementsFragment on Movements {
  __typename
  isRunningBalanceInSync
  movements { __typename ...MovementFragment }
  pagination { __typename ...PaginationFragment }
}`;

// src/Scrapers/Pipeline/Banks/OneZero/graphql/OneZeroFragmentsTransactions.ts
var TRANSACTION_DETAILS = `
fragment TransactionsDetailsData on TransactionDetails {
  __typename
  ... on BankTransfer {
    bank_transfer_details { __typename ...BankTransferDetailsData }
    book_date
    categories { __typename ...CategoryData }
    recurrences { __typename ...RecurrenceData }
    value_date
  }
  ... on Card {
    card_details { __typename ...CardDetailsData }
    categories { __typename ...CategoryData }
    recurrences { __typename ...RecurrenceData }
    value_date
  }
  ... on Cash {
    cash_details { __typename ...CashDetailsData }
    categories { __typename ...CategoryData }
    recurrences { __typename ...RecurrenceData }
    value_date
  }
  ... on Cheques {
    categories { __typename ...CategoryData }
    chequesDetails { __typename ...ChequesDetailsData }
    recurrences { __typename ...RecurrenceData }
    valueDate
    referenceNumber
    frontImageUrl
    backImageUrl
  }
  ... on Default {
    default_details { __typename ...DefaultDetailsData }
    recurrences { __typename ...RecurrenceData }
    value_date
  }
  ... on Fee {
    categories { __typename ...CategoryData }
    fee_details { __typename ...FeeDetailsData }
    value_date
  }
  ... on Loans {
    categories { __typename ...CategoryData }
    loan_details { __typename ...LoanDetailsData }
    recurrences { __typename ...RecurrenceData }
    value_date
  }
  ... on Mandate {
    categories { __typename ...CategoryData }
    mandate_details { __typename ...MandateDetailsData }
    recurrences { __typename ...RecurrenceData }
    value_date
  }
  ... on Savings {
    categories { __typename ...CategoryData }
    recurrences { __typename ...RecurrenceData }
    savings_details { __typename ...SavingsDetailsData }
    value_date
  }
  ... on SubscriptionTransaction {
    categories { __typename ...CategoryData }
    recurrences { __typename ...RecurrenceData }
    subscription_details { __typename ...SubscriptionDetailsData }
    value_date
  }
}`;
var TRANSACTION_WRAPPER = `
fragment TransactionFragment on Transaction {
  __typename
  baseTransaction { __typename ...BaseTransactionFragment }
  enrichment { __typename ...TransactionEnrichmentFragment }
  metadata { __typename ...TransactionEventMetadataFragment }
  referenceNumber
  transactionDetails { __typename ...TransactionsDetailsData }
}`;

// src/Scrapers/Pipeline/Banks/OneZero/graphql/OneZeroFragmentsDetails.ts
var BANK_TRANSFER_DETAILS = `
fragment BankTransferDetailsData on BankTransferDetails {
  __typename
  ... on CashBlockTransfer {
    counterParty {
      __typename
      ...CounterPartyTransferData
    }
    transferDescriptionKey
  }
  ... on RTGSReturnTransfer {
    transferDescriptionKey
  }
  ... on RTGSTransfer {
    transferDescriptionKey
  }
  ... on SwiftReturnTransfer {
    transferConversionRate
    transferDescriptionKey
  }
  ... on SwiftTransfer {
    transferConversionRate
    transferDescriptionKey
  }
  ... on Transfer {
    counterParty {
      __typename
      ...CounterPartyTransferData
    }
    transferDescriptionKey
  }
}`;
var CATEGORY_AND_RECURRENCE = `
fragment CategoryData on Category {
  __typename
  categoryId
  dataSource
  subCategoryId
}
fragment RecurrenceData on Recurrence {
  __typename
  dataSource
  isRecurrent
}`;
var CARD_DETAILS = `
fragment CardDetailsData on CardDetails {
  __typename
  ... on CardCharge {
    book_date
    cardDescriptionKey
  }
  ... on CardChargeFCY {
    book_date
    cardConversionRate
    cardDescriptionKey
    cardFCYAmount
    cardFCYCurrency
  }
  ... on CardMonthlySettlement {
    cardDescriptionKey
  }
  ... on CardRefund {
    cardDescriptionKey
  }
  ... on CashBlockCardCharge {
    cardDescriptionKey
  }
}`;
var CASH_DETAILS = `
fragment CashDetailsData on CashDetails {
  __typename
  ... on CashWithdrawal {
    cashDescriptionKey
  }
  ... on CashWithdrawalFCY {
    FCYAmount
    FCYCurrency
    cashDescriptionKey
    conversionRate
  }
}`;
var CHEQUES_DETAILS = `
fragment ChequesDetailsData on ChequesDetails {
  __typename
  ... on CashBlockChequeDeposit {
    bookDate
    chequesDescriptionKey
  }
  ... on ChequeDeposit {
    bookDate
    chequesDescriptionKey
  }
  ... on ChequeReturn {
    bookDate
    chequeReturnReason
    chequesDescriptionKey
  }
  ... on ChequeWithdrawal {
    chequesDescriptionKey
  }
}`;
var DEFAULT_DETAILS = `
fragment DefaultDetailsData on DefaultDetails {
  __typename
  ... on DefaultWithTransaction {
    defaultDescriptionKey
  }
  ... on DefaultWithoutTransaction {
    categories {
      __typename
      ...CategoryData
    }
    defaultDescriptionKey
  }
}`;
var FEE_DETAILS = `
fragment FeeDetailsData on FeeDetails {
  __typename
  ... on GeneralFee {
    feeDescriptionKey
  }
}`;

// src/Scrapers/Pipeline/Banks/OneZero/graphql/OneZeroFragments.ts
var MOVEMENTS_FRAGMENTS_2 = [
  LOAN_DETAILS,
  MANDATE_DETAILS,
  SAVINGS_DETAILS,
  SUBSCRIPTION_DETAILS,
  TRANSACTION_DETAILS,
  TRANSACTION_WRAPPER,
  MOVEMENT_AND_PAGINATION
].join("\n");

// src/Scrapers/Pipeline/Banks/OneZero/graphql/OneZeroMovementsBase.ts
var INSTRUMENT_AMOUNT = `
fragment TransactionInstrumentAmountFragment on TransactionInstrumentAmount {
  __typename
  instrumentAmount
  instrumentSymbol
  instrumentType
}`;
var COUNTER_PARTY_REFERENCE = `
fragment CounterPartyReferenceFragment on CounterPartyReference {
  __typename
  bankId
  bic
  branchCode
  id
  name
  type
}`;
var BASE_TRANSACTION = `
fragment BaseTransactionFragment on BaseTransaction {
  __typename
  accountId
  betweenOwnAccounts
  bookDate
  calculatedStatus
  chargeAmount { __typename ...TransactionInstrumentAmountFragment }
  clearingSystem
  counterParty { __typename ...CounterPartyReferenceFragment }
  currentPaymentNumber
  direction
  domainType
  isReversal
  method
  originalAmount { __typename ...TransactionInstrumentAmountFragment }
  portfolioId
  totalPaymentsCount
  transactionId
  transactionType
  valueDate
}`;
var CATEGORY_AND_RECURRENCE2 = `
fragment CategoryFragment on Category {
  __typename
  categoryId
  dataSource
  subCategoryId
}
fragment RecurrenceFragment on Recurrence {
  __typename
  dataSource
  isRecurrent
}`;
var TRANSACTION_ENRICHMENT = `
fragment TransactionEnrichmentFragment on TransactionEnrichment {
  __typename
  categories { __typename ...CategoryFragment }
  recurrences { __typename ...RecurrenceFragment }
}`;
var TRANSACTION_METADATA = `
fragment TransactionEventMetadataFragment on TransactionEventMetadata {
  __typename
  correlationId
  processingOrder
}`;
var COUNTER_PARTY_TRANSFER = `
fragment CounterPartyTransferData on CounterPartyTransfer {
  __typename
  accountId
  bank_id
  branch_code
  counter_party_name
}`;

// src/Scrapers/Pipeline/Banks/OneZero/graphql/OneZeroQueryRoots.ts
var GET_ACCOUNT_BALANCE_QUERY = `
query GetAccountBalance($portfolioId: String!, $accountId: String!) {
  balance(portfolioId: $portfolioId, accountId: $accountId) {
    currentAccountBalance
    currentAccountBalanceStr
    blockedAmountStr
    limitAmountStr
  }
}
`;
var GET_CUSTOMER_QUERY = `
query GetCustomer {
  customer {
    __typename
    customerId
    userId
    idType
    idNumber
    hebrewFirstName
    hebrewLastName
    latinFirstName
    latinLastName
    dateOfBirth
    lastLoginDate
    userEmail
    gender
    portfolioRelations {
      __typename
      customerId
      customerRole
      portfolioId
      initiator
      relationToInitiator
      status
    }
    portfolios {
      __typename
      accounts {
        __typename
        accountId
        accountType
        closingDate
        currency
        openingDate
        status
        subType
      }
      activationDate
      bank
      baseCurrency
      branch
      club
      clubDescription
      iban
      imageURL
      isJointAccount
      partnerName {
        __typename
        partnerFirstName
        partnerLastName
      }
      portfolioId
      portfolioNum
      portfolioType
      status
      subType
      onboardingCompleted
    }
    status
  }
}
`;
var GET_MOVEMENTS_ROOT = `query GetMovements(
  $portfolioId: String!
  $accountId: String!
  $pagination: PaginationInput!
  $language: BffLanguage!
) {
  movements(
    portfolioId: $portfolioId
    accountId: $accountId
    pagination: $pagination
    language: $language
  ) {
    __typename
    ...MovementsFragment
  }
}`;

// src/Scrapers/Pipeline/Banks/OneZero/graphql/OneZeroQueries.ts
var HINT = "oneZero" /* OneZero */;
var GET_MOVEMENTS = [
  GET_MOVEMENTS_ROOT,
  INSTRUMENT_AMOUNT,
  COUNTER_PARTY_REFERENCE,
  BASE_TRANSACTION,
  CATEGORY_AND_RECURRENCE2,
  TRANSACTION_ENRICHMENT,
  TRANSACTION_METADATA,
  COUNTER_PARTY_TRANSFER,
  BANK_TRANSFER_DETAILS,
  CATEGORY_AND_RECURRENCE,
  CARD_DETAILS,
  CASH_DETAILS,
  CHEQUES_DETAILS,
  DEFAULT_DETAILS,
  FEE_DETAILS,
  MOVEMENTS_FRAGMENTS_2
].join("\n");
var GET_CUSTOMER = GET_CUSTOMER_QUERY;
var GET_ACCOUNT_BALANCE = GET_ACCOUNT_BALANCE_QUERY;
registerWkQuery("customer", HINT, GET_CUSTOMER);
registerWkQuery("transactions", HINT, GET_MOVEMENTS);
registerWkQuery("balance", HINT, GET_ACCOUNT_BALANCE);

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigOneZero.ts
var ONEZERO_LOGIN_STEPS = [
  {
    name: "bind",
    urlTag: "identity.deviceToken",
    body: {
      shape: {
        extClientId: { $literal: "mobile" },
        os: { $literal: "Android" }
      }
    },
    extractsToCarry: { deviceToken: "/resultData/deviceToken" }
  },
  {
    name: "assertPassword",
    urlTag: "identity.otpPrepare",
    body: {
      shape: {
        factorValue: { $ref: "creds.phoneNumber" },
        deviceToken: { $ref: "carry.deviceToken" },
        otpChannel: { $literal: "SMS_OTP" }
      }
    },
    extractsToCarry: { otpContext: "/resultData/otpContext" }
  },
  {
    name: "assertOtp",
    urlTag: "identity.otpVerify",
    body: {
      shape: {
        otpContext: { $ref: "carry.otpContext" },
        otpCode: { $ref: "carry.otpCode" }
      }
    },
    extractsToCarry: { otpToken: "/resultData/otpToken" },
    preHook: { awaitCredsField: "otpCodeRetriever", intoCarryField: "otpCode" }
  },
  {
    name: "getIdToken",
    urlTag: "identity.getIdToken",
    body: {
      shape: {
        otpSmsToken: { $ref: "carry.otpToken" },
        email: { $ref: "creds.email" },
        pass: { $ref: "creds.password" },
        pinCode: { $literal: "" }
      }
    },
    extractsToCarry: { idToken: "/resultData/idToken" }
  },
  {
    name: "sessionToken",
    urlTag: "identity.sessionToken",
    body: {
      shape: {
        idToken: { $ref: "carry.idToken" },
        pass: { $ref: "creds.password" }
      }
    },
    extractsToCarry: { token: "/resultData/accessToken" }
  }
];
var WARM_START_CARRY_FIELD = "idToken";
var MINTING_STEP_INDEX = ONEZERO_LOGIN_STEPS.findIndex(
  (step) => WARM_START_CARRY_FIELD in step.extractsToCarry
);
var ONEZERO_API_DIRECT_CALL = {
  flow: "sms-otp",
  envelope: {},
  authScheme: "bearer",
  requiredCreds: { email: "nonEmpty", password: "nonEmpty" },
  // The identity host's WAF rejects any other client; see ONEZERO_USER_AGENT.
  staticHeaders: { "User-Agent": ONEZERO_USER_AGENT },
  // Matches Pepper and PayBox: lets pickWarmSeed retire a stale stored token
  // client-side instead of spending a round-trip to learn it from the bank,
  // and makes a legacy non-JWT token fall through to the cold path, so an
  // upgrade heals itself on the next run.
  jwtClaims: { freshnessField: "exp", skewSeconds: 60 },
  warmStart: {
    credsField: "otpLongTermToken",
    carryField: WARM_START_CARRY_FIELD,
    provider: "onezero",
    accountFields: ["email"],
    // Resume right after the step that mints the stored artifact: everything
    // before it is already satisfied by the seed, and everything after it —
    // the short-lived access token — must be minted fresh on every run.
    fromStepIndex: MINTING_STEP_INDEX + 1
  },
  probe: { queryTag: "customer" },
  steps: ONEZERO_LOGIN_STEPS
};
var PipelineBankConfigOneZero_default = ONEZERO_API_DIRECT_CALL;

// src/Scrapers/Pipeline/Banks/Mizrahi/scrape/MizrahiShapeHelpers.ts
var MIZRAHI_API = `${MIZRAHI_MTO}/Online/api`;
var NO_ACCOUNT_NUMBER2 = "Mizrahi logon account has no SnifAndNumber400";
function dataTokenOf(ctx) {
  if (!isSome(ctx.apiMediator)) return "";
  const session = ctx.apiMediator.value.getSessionContext();
  const token = session.mizrahiXsrf;
  return typeof token === "string" ? token : "";
}
function mizrahiHeaders(ctx) {
  const mizrahixsrftoken = dataTokenOf(ctx);
  return { ...MIZRAHI_STATIC_HEADERS, ...MIZRAHI_MTO_POST_HEADERS, mizrahixsrftoken };
}
function noVars5() {
  return {};
}
function toAcct5(raw, index) {
  const accountNumber = raw.SnifAndNumber400;
  if (typeof accountNumber !== "string" || accountNumber === "") {
    throw new ScraperError(NO_ACCOUNT_NUMBER2);
  }
  return { index, accountNumber };
}
function extractAccounts5(args) {
  const raw = args.sessionContext.accounts;
  if (!Array.isArray(raw)) return [];
  const accounts = raw;
  return accounts.map((account, index) => toAcct5(account, index));
}
function accountNumberOf7(acct) {
  return acct.accountNumber;
}

// src/Scrapers/Pipeline/Banks/Mizrahi/scrape/MizrahiShapeBalance.ts
var FOREIGN_SWITCH = "Mizrahi changeAccount did not land on the requested account";
function balanceUrl4() {
  return literalUrl(`${MIZRAHI_API}/SkyBL/changeAccount`);
}
function balanceVars3(acct) {
  return { selectedAccountIndex: acct.index };
}
function balanceIsAbsent2(body, acct) {
  const reply = body.body;
  if (reply?.SnifAndNumber400 !== acct.accountNumber) throw new ScraperError(FOREIGN_SWITCH);
  return !Number.isFinite(reply.YitraAdkanit);
}
function balanceExtract5(body) {
  return body.body?.YitraAdkanit ?? 0;
}

// src/Scrapers/Pipeline/Banks/Mizrahi/scrape/MizrahiShapeIdentifier.ts
var IDENTIFIER_KEY = "mizrahiIdentifier";
var SOLE_TXN_NUMBER = "1";
function legacyIdentifierOf(row) {
  const { MC02AsmahtaMekoritEZ: ref, TransactionNumber: txnNo } = row;
  if (typeof ref !== "string" || ref === "") return false;
  const isSplit = Boolean(txnNo) && String(txnNo) !== SOLE_TXN_NUMBER;
  if (isSplit) return `${ref}-${String(txnNo)}`;
  const numeric = Number.parseInt(ref, 10);
  return Number.isNaN(numeric) ? ref : numeric;
}
function withIdentifier(row) {
  const identifier = legacyIdentifierOf(row);
  if (identifier === false) return row;
  return { ...row, [IDENTIFIER_KEY]: identifier };
}

// src/Scrapers/Pipeline/Banks/Mizrahi/scrape/MizrahiShapeRowPosition.ts
var POSITIONAL_ROW_KEYS = /* @__PURE__ */ new Set(["RowNumber", "TotalRows"]);
function isPositional(entry) {
  const [key] = entry;
  return POSITIONAL_ROW_KEYS.has(key);
}
function withoutRowPosition(row) {
  const kept = Object.entries(row).filter((entry) => !isPositional(entry));
  return Object.fromEntries(kept);
}

// src/Scrapers/Pipeline/Banks/Mizrahi/scrape/MizrahiShapeTxns.ts
var MIZRAHI_DATE_FMT = "DD/MM/YYYY";
var HISTORY_DAYS = 365;
var PAGE_SIZE = 50;
var FOREIGN_PAGE = "Mizrahi get428Index page belongs to another account";
var NO_ACTION_GUID = "Mizrahi get428Index offers more rows without an actionGUID";
var FIRST_PAGE = { startRowIndex: 0, actionGuid: "" };
function positionOf(cursor) {
  return cursor === false ? FIRST_PAGE : cursor;
}
var IS_MIZRAHI_TXN_ROW = (row) => row.RecTypeSpecified === true;
function txnsUrl5() {
  return literalUrl(`${MIZRAHI_API}/SkyOSH/get428Index`);
}
function requestRange(ctx, windowEnd) {
  const now = /* @__PURE__ */ new Date();
  const floor = bankMomentOfInstant(now).subtract(HISTORY_DAYS, "days").toDate();
  const optionStart = ctx.options.startDate;
  const asked = optionStart > windowEnd ? windowEnd : optionStart;
  const rangeStart = floor > asked ? floor : asked;
  const rangeEnd = rangeStart > windowEnd ? rangeStart : windowEnd;
  return { rangeStart, rangeEnd };
}
function formattedWindow(ctx) {
  const windowEnd = ScrapeWindowEnd_default(ctx);
  const { rangeStart, rangeEnd } = requestRange(ctx, windowEnd);
  const inFromDate = bankMomentOfInstant(rangeStart).format(MIZRAHI_DATE_FMT);
  const inToDate = bankMomentOfInstant(rangeEnd).format(MIZRAHI_DATE_FMT);
  return { inFromDate, inToDate };
}
function txnsVars6(_acct, cursor, ctx) {
  const { inFromDate, inToDate } = formattedWindow(ctx);
  const { startRowIndex, actionGuid } = positionOf(cursor);
  const table = { startRowIndex, maxRow: PAGE_SIZE, actionGuid, sortExpression: "" };
  return { inToDate, inFromDate, inSugTnua: "", table, isFromSearch: false };
}
function ownedRows(args, items) {
  const owner = args.body.body?.fields?.AccountNumber;
  if (owner === void 0 || owner === args.acct.accountNumber) return items;
  throw new ScraperError(FOREIGN_PAGE);
}
function nextCursorOf2(cursor, resp) {
  const table = resp.body?.table;
  if (table?.isHasMoreRows !== true) return false;
  const actionGuid = table.actionGUID ?? "";
  if (actionGuid === "") throw new ScraperError(NO_ACTION_GUID);
  const { startRowIndex } = positionOf(cursor);
  return { startRowIndex: startRowIndex + PAGE_SIZE, actionGuid };
}
function txnsExtractPage7(args) {
  const resp = args.body;
  const rows = resp.body?.table?.rows ?? [];
  const txns = rows.filter(IS_MIZRAHI_TXN_ROW);
  const owned = ownedRows(args, txns);
  const items = owned.map(withoutRowPosition).map(withIdentifier);
  return { items, nextCursor: nextCursorOf2(args.cursor, resp) };
}

// src/Scrapers/Pipeline/Banks/Mizrahi/scrape/MizrahiShape.ts
var MIZRAHI_SHAPE = {
  stepName: "MizrahiScrape",
  accountNumberOf: accountNumberOf7,
  customer: {
    buildVars: noVars5,
    extractAccounts: extractAccounts5,
    skipFetch: true
  },
  balance: {
    buildVars: balanceVars3,
    extract: balanceExtract5,
    isAbsent: balanceIsAbsent2,
    urlTag: balanceUrl4(),
    method: "POST",
    extraHeaders: mizrahiHeaders
  },
  transactions: {
    buildVars: txnsVars6,
    extractPage: txnsExtractPage7,
    windowNarrowing: "windowEnd",
    auditIsTxnRow: IS_MIZRAHI_TXN_ROW,
    urlTag: txnsUrl5(),
    method: "POST",
    extraHeaders: mizrahiHeaders
  }
};
var MizrahiShape_default = MIZRAHI_SHAPE;

// src/Scrapers/Pipeline/Banks/OneZero/scrape/OneZeroShapeHelpers.ts
function firstAcct(p) {
  const head = p.accounts.at(0);
  if (!head) return [];
  const ref = {
    portfolioId: p.portfolioId,
    portfolioNum: p.portfolioNum,
    accountId: head.accountId
  };
  return [ref];
}
function customerEntryAccounts(c) {
  const portfolios = c.portfolios ?? [];
  return portfolios.flatMap(firstAcct);
}
function extractAccounts6(args) {
  const resp = args.body;
  return resp.customer.flatMap(customerEntryAccounts);
}
function accountNumberOf8(acct) {
  return acct.portfolioNum;
}
function customerVars2() {
  return {};
}
function balanceVars4(acct) {
  return { portfolioId: acct.portfolioId, accountId: acct.accountId };
}
function balanceExtract6(body) {
  const resp = body;
  return resp.balance.currentAccountBalance;
}

// src/Scrapers/Pipeline/Mediator/Scrape/CursorPagination.ts
var FIRST_PAGE_CURSOR_WIRE = JSON.parse("null");

// src/Scrapers/Pipeline/Banks/OneZero/scrape/OneZeroShapeTxns.ts
var MOVEMENTS_LIMIT = 50;
var LANGUAGE = "HEBREW";
function pickNextCursor(hasMore, cursor) {
  if (!hasMore) return false;
  if (cursor === false) return false;
  if (cursor === "") return false;
  return cursor;
}
function wireCursor(cursor) {
  if (cursor === false) return FIRST_PAGE_CURSOR_WIRE;
  return cursor;
}
function txnsVars7(acct, cursor) {
  const base = { portfolioId: acct.portfolioId, accountId: acct.accountId, language: LANGUAGE };
  const pagination = { cursor: wireCursor(cursor), limit: MOVEMENTS_LIMIT };
  return { ...base, pagination };
}
function txnsExtractPage8(args) {
  const resp = args.body;
  const { movements, pagination } = resp.movements;
  const cursorIn = pagination.cursor ?? false;
  const nextCursor = pickNextCursor(pagination.hasMore, cursorIn);
  return { items: movements, nextCursor };
}
function resolveStartDate(ctx) {
  const now = /* @__PURE__ */ new Date();
  const defaultStart = bankMomentOfInstant(now).subtract(1, "years").add(1, "day").toDate();
  const optionStart = ctx.options.startDate;
  return defaultStart > optionStart ? defaultStart : optionStart;
}
function stopPredicate(acc, ctx) {
  if (acc.length === 0) return false;
  const last = acc.at(-1);
  const raw = last?.movementTimestamp;
  if (typeof raw !== "string") return false;
  if (raw === "") return false;
  return new Date(raw) < resolveStartDate(ctx);
}

// src/Scrapers/Pipeline/Banks/OneZero/scrape/OneZeroShape.ts
var ONE_ZERO_SHAPE = {
  stepName: "OneZeroScrape",
  accountNumberOf: accountNumberOf8,
  customer: { buildVars: customerVars2, extractAccounts: extractAccounts6 },
  balance: { buildVars: balanceVars4, extract: balanceExtract6, fallbackOnFail: 0 },
  transactions: {
    buildVars: txnsVars7,
    extractPage: txnsExtractPage8,
    windowNarrowing: "providerCursor",
    stop: stopPredicate
  }
};
var OneZeroShape_default = ONE_ZERO_SHAPE;

// src/Scrapers/Pipeline/Banks/OtsarHahayal/scrape/OtsarHahayalShape.ts
var OTSAR_HAHAYAL_SHAPE = FibiGroupShape_default({
  brand: OTSAR_HAHAYAL_BRAND,
  stepName: "OtsarHahayalScrape",
  windowNarrowing: "windowEnd"
});
var OtsarHahayalShape_default = OTSAR_HAHAYAL_SHAPE;

// src/Scrapers/Pipeline/Banks/Pagi/scrape/PagiShape.ts
var PAGI_SHAPE = FibiGroupShape_default({
  brand: PAGI_BRAND,
  stepName: "PagiScrape",
  windowNarrowing: "windowEnd"
});
var PagiShape_default = PAGI_SHAPE;

// src/Scrapers/Pipeline/Banks/BankPipelineTableC.ts
var BANK_PIPELINE_TABLE_C = {
  ["mizrahi" /* Mizrahi */]: bankEntry(MIZRAHI_API_DIRECT_CALL, MizrahiShape_default),
  ["oneZero" /* OneZero */]: bankEntry(PipelineBankConfigOneZero_default, OneZeroShape_default),
  ["otsarHahayal" /* OtsarHahayal */]: bankEntry(OTSAR_HAHAYAL_API_DIRECT_CALL, OtsarHahayalShape_default),
  ["pagi" /* Pagi */]: bankEntry(PAGI_API_DIRECT_CALL, PagiShape_default)
};
var BankPipelineTableC_default = BANK_PIPELINE_TABLE_C;

// src/Scrapers/Pipeline/Banks/Pepper/graphql/PepperQueries.ts
var HINT2 = "pepper" /* Pepper */;
var USER_DATA_V2 = `
query UserDataV2 {
  userDataV2 {
    getUserDataV2 {
      customerAndAccounts {
        customerId
        accounts {
          accountId
          accountNumber
          accountCategory
        }
      }
    }
  }
}
`;
var FETCH_ACCOUNT_BALANCE = `
query fetchAccountBalance($accountId: String!) {
  accounts {
    balance(accountId: $accountId) {
      currentBalance
    }
  }
}
`;
var TRANSACTIONS = `
query Transactions(
  $accountId: String!
  $from: String
  $to: String
  $pageNumber: Int
  $pageCount: Int
) {
  accounts {
    oshTransactionsNew(
      accountId: $accountId
      from: $from
      to: $to
      pageNumber: $pageNumber
      pageCount: $pageCount
    ) {
      totalCount
      transactions {
        transactionId
        transactionAmount
        bookingDate
        effectiveDate
        currency
        description
        title
        subTitle
        referenceNumber
        liquidityStatus
      }
      pendingTransactions {
        transactionId
        transactionAmount
        bookingDate
        effectiveDate
        currency
        description
        title
        subTitle
        referenceNumber
        liquidityStatus
      }
    }
  }
}
`;
registerWkQuery("customer", HINT2, USER_DATA_V2);
registerWkQuery("balance", HINT2, FETCH_ACCOUNT_BALANCE);
registerWkQuery("transactions", HINT2, TRANSACTIONS);

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigPayBoxCrypto.ts
var SIGN_KEY = "Z4B4&45la23kz23)-432aa1@#^4hjdss";
var PIN_SUFFIX = "|<>?xdo34^mnbjh(54hnaGqaOgndsYTa";
var KEY_EXCHANGE_SALT = "%as2@1FaY$)(mLq%!cx";
var PAYBOX_HMAC_HEADER_SIGNER = {
  algorithm: "HMAC-SHA256",
  timestampHeader: "X-Timestamp",
  nonceHeader: "X-Nonce",
  signatureHeader: "X-Signature"
};
var PAYBOX_CANONICAL = {
  parts: ["tsMs", "deviceId"],
  separator: "|",
  escapeFrom: "",
  escapeTo: "",
  sortQueryParams: false,
  clientVersion: ""
};
var PAYBOX_LOGIN_SIGNER = {
  algorithm: "AES-CBC-PKCS7",
  keyRef: "config.secrets.signKey",
  ivStrategy: "random-16",
  ivCarrySlot: "ivHex",
  canonical: PAYBOX_CANONICAL,
  bodySignatureField: "/signature",
  bodyIvField: "/iv",
  outputPostfix: "\n"
};
var PAYBOX_SCRAPE_SIGNER = {
  algorithm: "AES-CBC-PKCS7",
  keyRef: "config.secrets.signKey",
  ivStrategy: "random-16",
  ivCarrySlot: "ivHex",
  canonical: PAYBOX_CANONICAL,
  bodySignatureField: "/auth/signature",
  outputPostfix: "\n"
};
var PAYBOX_SECRETS = Object.freeze({
  signKey: SIGN_KEY,
  pinSuffix: PIN_SUFFIX,
  keyExchangeSalt: KEY_EXCHANGE_SALT
});

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigPayBoxSteps.ts
var DEVICE_INFO = {
  os: { $literal: "android" },
  osVer: { $literal: "13" },
  platform: { $literal: "google sdk_gphone64_x86_64" },
  platformVer: { $literal: "TE1A.240213.009" },
  appVer: { $literal: "5.7.3" },
  uuid: { $ref: "carry.deviceId16Hex" }
};
var OTP_CRYPTO_FIELD_BASE = {
  keyRef: "carry.otpKey",
  outputPostfix: "\n",
  writeTo: "/pin",
  scrubFromCarry: "otpDigitsPlain"
};
function buildOtpCryptoField(ivSlot) {
  return { ...OTP_CRYPTO_FIELD_BASE, ivRef: `carry.${ivSlot}` };
}
var IV_HEX_REF = "carry.ivHex";
var PHONE_NUMBER_REF = "creds.phoneNumber";
var ACCESS_TOKEN_POINTER = "/content/access_token";
var PHONE_VALIDATE_STEP = {
  name: "bind",
  urlTag: "identity.phoneValidate",
  body: {
    shape: {
      iv: { $ref: IV_HEX_REF },
      phoneNum: { $ref: PHONE_NUMBER_REF },
      isVoiceCall: { $literal: false },
      deviceInfo: DEVICE_INFO
    }
  },
  extractsToCarry: {
    // PayBox wraps all responses in `{ code, content: {…} }`; the
    // extractor walks into `/content/…` to reach the payload. Validated
    // against `c:/tmp/paybox-capture-2026-05-23/paybox-history.mitmflow`
    // flow [04].
    accessToken1: ACCESS_TOKEN_POINTER
  }
};
var PIN_VALIDATION_STEP = {
  name: "assertPassword",
  urlTag: "identity.pinValidation",
  body: {
    shape: {
      iv: { $ref: IV_HEX_REF },
      phoneNum: { $ref: PHONE_NUMBER_REF },
      access_token: { $ref: "carry.accessToken1" },
      deviceInfo: DEVICE_INFO,
      pinIv: { $ref: "carry.pinIv1" }
    }
  },
  extractsToCarry: {
    accessToken2: ACCESS_TOKEN_POINTER
  },
  preHook: {
    awaitCredsField: "otpCodeRetriever",
    intoCarryField: "otpDigitsPlain",
    cryptoField: buildOtpCryptoField("pinIv1")
  }
};
var LOGIN_BY_SMS_STEP = {
  name: "assertOtp",
  urlTag: "identity.loginBySms",
  body: {
    shape: {
      iv: { $ref: IV_HEX_REF },
      phoneNum: { $ref: PHONE_NUMBER_REF },
      access_token: { $ref: "carry.accessToken2" },
      lang: { $literal: "heb" },
      deviceInfo: DEVICE_INFO,
      pinIv: { $ref: "carry.pinIv2" }
    }
  },
  extractsToCarry: {
    token: ACCESS_TOKEN_POINTER,
    uId: "/content/uId"
  },
  preHook: {
    awaitCredsField: "otpCodeRetriever",
    intoCarryField: "otpDigitsPlain",
    cryptoField: buildOtpCryptoField("pinIv2")
  }
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigPayBox.ts
var PAYBOX_PB_SESSION = randomUUID();
var PAYBOX_STATIC_HEADERS = Object.freeze({
  "Content-Type": "application/json; charset=UTF-8",
  "User-Agent": "okhttp/4.12.0",
  "Accept-Encoding": "gzip",
  "access-control-allow-origin": "https://apipin.payboxapp.com/api/2.0/",
  "pb-rt-bucket": "0",
  pbsession: PAYBOX_PB_SESSION,
  "x-dynatrace": "MT_3_1_1330423967_1-0_e342ec24-101d-44ae-a530-a6f38c018350_14_163_41"
});
var PAYBOX_AUTH_ENVELOPE_DEFAULTS = Object.freeze({
  appVer: "5.7.3",
  os: "android-13",
  type: "pb"
});
var PAYBOX_LOGIN_STEPS = [PHONE_VALIDATE_STEP, PIN_VALIDATION_STEP, LOGIN_BY_SMS_STEP];
var PAYBOX_API_DIRECT_CALL = {
  flow: "sms-otp",
  envelope: {},
  authScheme: "raw",
  requiredCreds: { phoneNumber: "nonEmpty" },
  staticHeaders: PAYBOX_STATIC_HEADERS,
  secrets: PAYBOX_SECRETS,
  jwtClaims: { freshnessField: "exp", skewSeconds: 60 },
  warmStart: {
    credsField: "otpLongTermToken",
    carryField: "token",
    provider: "paybox",
    accountFields: ["phoneNumber"],
    // PayBox can log in with only the phone number, so the account tag
    // falls back to this bank tag when no password is supplied.
    accountTagKey: "paybox-warm-token-v1",
    // Skip every login step on the warm path — the cached JWT IS
    // the final token. Derived from steps.length so adding or
    // removing a step keeps the warm-skip range aligned.
    fromStepIndex: PAYBOX_LOGIN_STEPS.length
  },
  signer: PAYBOX_LOGIN_SIGNER,
  seedCarryFromCreds: [
    { field: "deviceId16Hex", bootstrap: { kind: "sha256-prefix-16", from: "phoneNumber" } },
    // Warm-start seeds: extract `uId` from the cached JWT's `pl.uId`
    // claim so the class-y scrape bodies can reference `$ref: carry.uId`
    // even when the login steps that would otherwise extract it are
    // skipped via `warmStart.fromStepIndex`. Marked `optional: true`
    // so the cold path (no cached `otpLongTermToken` in creds) doesn't
    // fail at carry init — the SMS-OTP flow's third step
    // (`LOGIN_BY_SMS_STEP.extractsToCarry.uId`) fills the same slot
    // from the live login response.
    {
      field: "uId",
      bootstrap: {
        kind: "jwt-claim",
        from: "otpLongTermToken",
        claim: "pl.uId",
        optional: true
      }
    }
  ],
  derivedCarry: [
    {
      into: "otpKey",
      parts: ["carry.deviceId16Hex", "config.secrets.pinSuffix"],
      separator: "|",
      truncateBytes: 32
    }
  ],
  steps: [...PAYBOX_LOGIN_STEPS]
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigPepperDevice.ts
var DEVICE_DETAILS_LITERAL = {
  hw_type: "Phone",
  tampered: true,
  sim_operator: "310260",
  roaming: false,
  device_model: "Google/sdk_gphone64_x86_64",
  os_version: "13",
  jailbroken: true,
  security_patch: "2024-03-01",
  sim_operator_name: "T-Mobile",
  frontal_camera: false,
  has_hw_security: false,
  screen_lock: false,
  os_type: "Android",
  boot_loader: "unknown",
  base_os: "",
  logged_users: 0,
  persistence_mode: "false",
  last_reboot: 85993,
  tz: "GMT",
  sflags: -3,
  supported_abis: ["x86_64"]
};
function toGrantedPermission(name) {
  return { name, granted: true };
}
var APP_PERMISSIONS_LITERAL = [
  "android.permission.INTERNET",
  "android.permission.ACCESS_NETWORK_STATE",
  "com.google.android.c2dm.permission.RECEIVE",
  "com.google.android.gms.permission.AD_ID",
  "android.permission.RECEIVE_BOOT_COMPLETED",
  "android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
  "android.permission.VIBRATE",
  "android.permission.WAKE_LOCK",
  "android.permission.ACCESS_WIFI_STATE",
  "android.permission.DOWNLOAD_WITHOUT_NOTIFICATION",
  "android.permission.ACCESS_ADSERVICES_ATTRIBUTION",
  "android.permission.USE_FINGERPRINT",
  "android.permission.USE_BIOMETRIC",
  "android.permission.READ_PROFILE",
  "android.permission.ACCESS_ADSERVICES_AD_ID",
  "android.permission.FOREGROUND_SERVICE",
  "com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE",
  "com.google.android.providers.gsf.permission.READ_GSERVICES",
  "com.pepper.ldb.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION",
  "android.permission.NFC",
  "android.permission.USE_FULL_SCREEN_INTENT",
  "android.permission.SCHEDULE_EXACT_ALARM",
  "android.permission.ACCESS_NOTIFICATION_POLICY"
].map(toGrantedPermission);
var CAPABILITIES_LITERAL = {
  fido2_user_verifying_platform_authenticator_available: false,
  audio_acquisition_supported: true,
  finger_print_supported: false,
  image_acquisition_supported: true,
  persistent_keys_supported: true,
  face_id_key_bio_protection_supported: false,
  fido2_client_present: true,
  dyadic_present: false,
  installed_plugins: [],
  host_provided_features: "19"
};
var COLLECTOR_STATE_LITERAL = {
  accounts: "active",
  devicedetails: "active",
  contacts: "active",
  owner: "active",
  locationcountry: "active",
  bluetooth: "active",
  externalsdkdetails: "active",
  hwauthenticators: "active",
  capabilities: "active",
  largedata: "active",
  localenrollments: "active",
  devicefingerprint: "active",
  apppermissions: "active",
  software: "disabled",
  location: "disabled"
};
var HW_AUTHENTICATORS_LITERAL = {
  device_biometrics: {
    supported: true,
    user_registered: false,
    possible_types: ["fingerprint"]
  },
  fingerprint: { supported: false, user_registered: false },
  face_id: { supported: false, user_registered: false }
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigPepperFingerprint.ts
var AID = "DIGITAL_BLL";
var LOCALE = "en-US";
var APK_VERSION = "11.5.5";
var TS_CLIENT_VERSION = "8.2.3 (10870);[1,2,3,6,7,8,10,11,12,14,28,19,27]";
function extractSdkVersionMetadata(clientVersion) {
  const parts = clientVersion.split(";");
  return parts[0].trim();
}
var SDK_VERSION_METADATA = extractSdkVersionMetadata(TS_CLIENT_VERSION);
function asLiteralFields(source) {
  const entries = Object.entries(source).map(([key, value]) => [
    key,
    { $literal: value }
  ]);
  const fields = Object.fromEntries(entries);
  return fields;
}
var PEPPER_FINGERPRINT = {
  shape: {
    metadata: {
      scheme_version: { $literal: 2 },
      physical_app_id: { $literal: "com.pepper.ldb" },
      version: { $literal: SDK_VERSION_METADATA },
      timestamp: { $ref: "now" }
    },
    content: {
      hw_authenticators: { $literal: HW_AUTHENTICATORS_LITERAL },
      device_details: {
        ...asLiteralFields(DEVICE_DETAILS_LITERAL),
        device_name: { $ref: "carry.deviceName" },
        master_key_generated: { $ref: "nowMs" }
      },
      app_permissions: { $literal: APP_PERMISSIONS_LITERAL },
      capabilities: { $literal: CAPABILITIES_LITERAL },
      collector_state: { $literal: COLLECTOR_STATE_LITERAL },
      local_enrollments: { $literal: {} }
    }
  }
};
var STATIC_HEADERS = {
  "X-TS-Client-Version": TS_CLIENT_VERSION,
  "User-Agent": "okhttp/4.12.0"
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigPepperSteps.ts
var HEADER_TYPE_FLOW_ID = "flow_id";
var HEADER_TYPE_UID = "uid";
var FLOW_ID_REF = "carry.flowId";
var PHONE_NUMBER_REF2 = "creds.phoneNumber";
var BIND_STEP = {
  name: "bind",
  urlTag: "auth.bind",
  queryTemplate: {
    aid: { $literal: AID },
    locale: { $literal: LOCALE },
    tsm: { $ref: "nowMs" }
  },
  body: {
    shape: {
      headers: [
        {
          type: { $literal: HEADER_TYPE_FLOW_ID },
          flow_id: { $ref: FLOW_ID_REF }
        },
        {
          type: { $literal: HEADER_TYPE_UID },
          uid: { $ref: PHONE_NUMBER_REF2 }
        }
      ],
      data: {
        collection_result: { $ref: "fingerprint" },
        public_key: {
          key: { $ref: "keypair.ec.publicKeyBase64" },
          type: { $literal: "ec" }
        },
        encryption_public_key: {
          key: { $ref: "keypair.rsa.publicKeyBase64" },
          type: { $literal: "rsa" }
        },
        params: {
          CellPhoneID: { $ref: "carry.clientInstanceId" },
          Version_App: { $literal: APK_VERSION },
          transactionId: { $ref: "uuid" }
        }
      }
    }
  },
  extractsToCarry: {
    challenge: "/data/challenge",
    pwdAssertionId: "/data/control_flow/0/methods/?type=password/assertion_id",
    sessionId: "/headers/*session_id",
    deviceId: "/headers/*device_id"
  },
  cookieJar: true
};
var ASSERT_PWD_STEP = {
  name: "assertPassword",
  urlTag: "auth.assert",
  queryTemplate: {
    aid: { $literal: AID },
    did: { $ref: "carry.deviceId" },
    sid: { $ref: "carry.sessionId" },
    locale: { $literal: LOCALE },
    tsm: { $ref: "nowMs" }
  },
  body: {
    shape: {
      headers: [
        {
          type: { $literal: HEADER_TYPE_FLOW_ID },
          flow_id: { $ref: FLOW_ID_REF }
        },
        {
          type: { $literal: HEADER_TYPE_UID },
          uid: { $ref: PHONE_NUMBER_REF2 }
        }
      ],
      data: {
        action: { $literal: "authentication" },
        assert: { $literal: "authenticate" },
        assertion_id: { $ref: "carry.pwdAssertionId" },
        fch: { $ref: "carry.challenge" },
        data: { password: { $ref: "creds.password" } },
        method: { $literal: "password" }
      }
    }
  },
  extractsToCarry: {
    smsAssertionId: "/data/control_flow/0/methods/*channels/?type=sms/assertion_id"
  },
  cookieJar: true
};
var ASSERT_OTP_STEP = {
  name: "assertOtp",
  urlTag: "auth.assert",
  queryTemplate: {
    aid: { $literal: AID },
    did: { $ref: "carry.deviceId" },
    sid: { $ref: "carry.sessionId" },
    locale: { $literal: LOCALE },
    tsm: { $ref: "nowMs" }
  },
  body: {
    shape: {
      headers: [
        {
          type: { $literal: HEADER_TYPE_FLOW_ID },
          flow_id: { $ref: FLOW_ID_REF }
        },
        {
          type: { $literal: HEADER_TYPE_UID },
          uid: { $ref: PHONE_NUMBER_REF2 }
        }
      ],
      data: {
        action: { $literal: "authentication" },
        assert: { $literal: "authenticate" },
        assertion_id: { $ref: "carry.smsAssertionId" },
        fch: { $ref: "carry.challenge" },
        data: { otp: { $ref: "carry.otpCode" } },
        method: { $literal: "otp" }
      }
    }
  },
  extractsToCarry: { token: "/data/token" },
  preHook: {
    awaitCredsField: "otpCodeRetriever",
    intoCarryField: "otpCode"
  },
  cookieJar: true
};

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigPepperResumeSteps.ts
var LOGIN_STEP3 = {
  name: "login",
  urlTag: "auth.login",
  queryTemplate: {
    aid: { $literal: AID },
    did: { $ref: "carry.deviceId" },
    locale: { $literal: LOCALE },
    tsm: { $ref: "nowMs" }
  },
  body: {
    shape: {
      headers: BIND_STEP.body.shape.headers,
      data: {
        collection_result: { $ref: "fingerprint" },
        policy_request_id: { $literal: "default" },
        params: BIND_STEP.body.shape.data.params
      }
    }
  },
  extractsToCarry: {
    challenge: "/data/challenge",
    pwdAction: "/data/control_flow/0/type",
    pwdAssertionId: "/data/control_flow/0/methods/?type=password/assertion_id",
    sessionId: "/headers/*session_id"
  },
  cookieJar: true
};
var RESUME_ASSERT_STEP = {
  ...ASSERT_PWD_STEP,
  body: {
    shape: {
      headers: ASSERT_PWD_STEP.body.shape.headers,
      data: {
        ...ASSERT_PWD_STEP.body.shape.data,
        action: { $ref: "carry.pwdAction" }
      }
    }
  },
  extractsToCarry: { token: "/data/token" }
};
var PEPPER_RESUME_STEPS = [LOGIN_STEP3, RESUME_ASSERT_STEP];
var PipelineBankConfigPepperResumeSteps_default = PEPPER_RESUME_STEPS;

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigPepper.ts
var PEPPER_API_DIRECT_CALL = {
  flow: "sms-otp",
  envelope: {},
  authScheme: "raw",
  requiredCreds: { phoneNumber: "nonEmpty", password: "nonEmpty" },
  staticHeaders: STATIC_HEADERS,
  jwtClaims: { freshnessField: "exp", skewSeconds: 60 },
  warmStart: {
    credsField: "otpLongTermToken",
    carryField: "token",
    fromStepIndex: 3,
    provider: "pepper",
    accountFields: ["phoneNumber"]
  },
  signer: {
    algorithm: "ECDSA-P256",
    encoding: "DER",
    headerName: "Content-Signature",
    schemeTag: 4,
    canonical: {
      parts: ["pathAndQuery", "clientVersion", "bodyJson"],
      separator: "%%",
      escapeFrom: "%%",
      escapeTo: String.raw`\%`,
      sortQueryParams: true,
      clientVersion: TS_CLIENT_VERSION
    }
  },
  fingerprint: PEPPER_FINGERPRINT,
  probe: { queryTag: "customer" },
  steps: [BIND_STEP, ASSERT_PWD_STEP, ASSERT_OTP_STEP],
  seedCarryFromCreds: [
    { field: "clientInstanceId", bootstrap: { kind: "random-uuid" } },
    { field: "deviceName", bootstrap: { kind: "sha256-prefix-16", from: "phoneNumber" } }
  ],
  persistentAuth: {
    kind: "bound-device",
    provider: "pepper",
    resumeSteps: PipelineBankConfigPepperResumeSteps_default,
    clientInstanceIdField: "clientInstanceId",
    deviceIdField: "deviceId",
    accountField: "phoneNumber",
    freshnessMarginSeconds: 300
  }
};
var PipelineBankConfigPepper_default = PEPPER_API_DIRECT_CALL;

// src/Scrapers/Pipeline/Registry/Config/PipelineBankConfigVisaCal.ts
var VISACAL_LOGIN_HEADERS = Object.freeze({
  accept: "application/json",
  "content-type": "application/json; charset=UTF-8",
  platform: "android",
  version: "6.26.17",
  "user-agent": "Mozilla/5.0 (Linux; Android 11; Pixel 3 Build/RQ1A.210105.003; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36",
  "x-site-id": "8D37DF16-5812-4ACD-BAE7-CD1A5BFA2207"
});
var VISACAL_OUTCOME = {
  codePointer: "/statusCode",
  successCodes: ["1"],
  failureMap: { "4": "INVALID_PASSWORD" /* InvalidPassword */ },
  defaultFailure: "GENERIC" /* Generic */
};
var VISACAL_EXTRACTS = { token: "/result/calConnectToken", hash: "/result/hash" };
var REGULAR_LOGIN_STEP = {
  name: "login",
  urlTag: "auth.login",
  body: {
    shape: {
      username: { $ref: "creds.username" },
      password: { $ref: "creds.password" },
      uuid: { $ref: "uuid" },
      newPassword: { $literal: null }
    }
  },
  extractsToCarry: VISACAL_EXTRACTS,
  outcome: VISACAL_OUTCOME
};
var BIO_LOGIN_STEP = {
  name: "resume",
  urlTag: "auth.resume",
  body: { shape: { hash: { $ref: "carry.hash" } } },
  extractsToCarry: VISACAL_EXTRACTS,
  outcome: VISACAL_OUTCOME
};
var VISACAL_API_DIRECT_CALL = {
  flow: "sms-otp",
  envelope: {},
  authScheme: "prefixed",
  authPrefix: "CALAuthScheme ",
  staticHeaders: VISACAL_LOGIN_HEADERS,
  requiredCreds: { username: "nonEmpty", password: "nonEmpty" },
  warmStart: {
    credsField: "otpLongTermToken",
    carryField: "hash",
    fromStepIndex: 1,
    validation: "bank-call",
    provider: "visacal",
    accountFields: ["username"]
  },
  steps: [REGULAR_LOGIN_STEP, BIO_LOGIN_STEP]
};
var PipelineBankConfigVisaCal_default = VISACAL_API_DIRECT_CALL;
var HMAC_KEY_BYTES = 32;
function hashBody(bodyBytes2) {
  return createHash("sha256").update(bodyBytes2).digest("base64");
}
function buildHmacCanonical(args) {
  const method = args.method.toUpperCase();
  return `${method}:${args.path}:${args.timestamp}:${args.nonce}:${args.bodyHash}`;
}
function validateHmacKey(keyBytes) {
  if (keyBytes.length === HMAC_KEY_BYTES) return succeed(true);
  const got = String(keyBytes.length);
  const want = String(HMAC_KEY_BYTES);
  return fail("GENERIC" /* Generic */, `HMAC key must be ${want} bytes; got ${got}`);
}
function signCanonicalHmac(keyBytes, canonical2) {
  const keyCheck = validateHmacKey(keyBytes);
  if (!isOk(keyCheck)) return keyCheck;
  const canonicalBytes2 = Buffer.from(canonical2, "utf8");
  const digest = createHmac("sha256", keyBytes).update(canonicalBytes2).digest("base64");
  return succeed(digest);
}
function signRequest2(args) {
  const bodyHash = hashBody(args.bodyBytes);
  const canonical2 = buildHmacCanonical({ ...args, bodyHash });
  const sig = signCanonicalHmac(args.hmacKey, canonical2);
  if (!isOk(sig)) return sig;
  const { timestamp, nonce } = args;
  return succeed({ timestamp, nonce, bodyHash, canonical: canonical2, signature: sig.value });
}
function mintNonce() {
  return randomUUID();
}

// src/Scrapers/Pipeline/Mediator/Api/ApiMediator.hmacHeaders.ts
var HMAC_KEY_SLOT = "hmacSigningKeyHex";
var HMAC_SIGNER_SLOT = "hmacHeaderSigner";
var NO_HMAC_HEADERS = Object.freeze({});
function readKeyHex(session) {
  const value = session[HMAC_KEY_SLOT];
  return typeof value === "string" ? value : "";
}
function isHeaderName2(value) {
  return typeof value === "string" && value !== "";
}
function isHmacSigner(value) {
  if (value === null || typeof value !== "object") return false;
  const candidate = value;
  if (candidate.algorithm !== "HMAC-SHA256") return false;
  const hasTimestamp = isHeaderName2(candidate.timestampHeader);
  const hasNonce = isHeaderName2(candidate.nonceHeader);
  const hasSignature = isHeaderName2(candidate.signatureHeader);
  return hasTimestamp && hasNonce && hasSignature;
}
function toBodyBytes(body, encoding) {
  if (body === void 0) {
    const empty = Buffer.alloc(0);
    return succeed(empty);
  }
  const written = writePostBody(body, encoding);
  if (!isOk(written)) return written;
  const bytes = Buffer.from(written.value.body, "utf8");
  return succeed(bytes);
}
function toHeaderMap(signer, signed) {
  return {
    [signer.timestampHeader]: signed.timestamp,
    [signer.nonceHeader]: signed.nonce,
    [signer.signatureHeader]: signed.signature
  };
}
function buildSignArgs(resolved) {
  const bodyBytes2 = toBodyBytes(resolved.args.body, resolved.args.bodyEncoding);
  if (!isOk(bodyBytes2)) return bodyBytes2;
  const url = new URL(resolved.args.url);
  const hmacKey = Buffer.from(resolved.keyHex, "hex");
  const timestamp = Date.now().toString();
  const nonce = mintNonce();
  const request = { method: resolved.args.method, path: url.pathname, bodyBytes: bodyBytes2.value };
  return succeed({ ...request, hmacKey, timestamp, nonce });
}
function signResolved(resolved) {
  const signArgs = buildSignArgs(resolved);
  if (!isOk(signArgs)) return NO_HMAC_HEADERS;
  const signed = signRequest2(signArgs.value);
  if (!isOk(signed)) return NO_HMAC_HEADERS;
  return toHeaderMap(resolved.signer, signed.value);
}
function buildHmacHeaders(args) {
  const keyHex = readKeyHex(args.session);
  const signerValue = args.session[HMAC_SIGNER_SLOT];
  if (keyHex === "" || !isHmacSigner(signerValue)) return NO_HMAC_HEADERS;
  return signResolved({ keyHex, signer: signerValue, args });
}
var HMAC_KEY_BYTES2 = 32;
var EXCHANGE_CIPHER_ALGO = "aes-256-cbc";
function fitToLength(value, length, padChar) {
  if (value.length >= length) return value.slice(0, length);
  return value.padEnd(length, padChar);
}
function deriveExchangeKey(args) {
  const combined = `${args.seed}${args.salt}`;
  const sized = fitToLength(combined, args.length, args.padChar);
  return Buffer.from(sized, "utf8");
}
function toErrorMessage2(err) {
  return err instanceof Error ? err.message : String(err);
}
function decryptToPlaintext(args) {
  const iv = Buffer.from(args.ivHex, "hex");
  const ciphertext = Buffer.from(args.ciphertextB64, "base64");
  const decipher = createDecipheriv(EXCHANGE_CIPHER_ALGO, args.keyBytes, iv);
  const head = decipher.update(ciphertext);
  const tail = decipher.final();
  const plaintext = Buffer.concat([head, tail]);
  return plaintext.toString("utf8");
}
function tryDecryptToPlaintext(args) {
  try {
    const plaintext = decryptToPlaintext(args);
    return succeed(plaintext);
  } catch (error) {
    return fail("GENERIC" /* Generic */, `key-exchange decrypt failed: ${toErrorMessage2(error)}`);
  }
}
function ensureHmacKeyLength(hmacKey) {
  if (hmacKey.length === HMAC_KEY_BYTES2) return succeed(hmacKey);
  const want = String(HMAC_KEY_BYTES2);
  const got = String(hmacKey.length);
  return fail("GENERIC" /* Generic */, `exchanged HMAC key must be ${want} bytes; got ${got}`);
}
function decryptExchangedHmacKey(args) {
  const plaintextProc = tryDecryptToPlaintext(args);
  if (!isOk(plaintextProc)) return plaintextProc;
  const hmacKey = Buffer.from(plaintextProc.value, "hex");
  if (hmacKey.toString("hex") !== plaintextProc.value.toLowerCase()) {
    return fail("GENERIC" /* Generic */, "exchanged HMAC key must be canonical hexadecimal");
  }
  return ensureHmacKeyLength(hmacKey);
}

// src/Scrapers/Pipeline/Banks/PayBox/scrape/PayBoxAuthEnvelope.ts
function readSessionContext(ctx) {
  if (!isSome(ctx.apiMediator)) return {};
  return ctx.apiMediator.value.getSessionContext();
}
function sessionString(session, key) {
  const value = session[key];
  return typeof value === "string" ? value : "";
}
function tokenFromCreds(ctx) {
  const raw = ctx.credentials;
  const creds = raw ?? {};
  return creds.otpLongTermToken ?? "";
}
function resolveToken(ctx) {
  const session = readSessionContext(ctx);
  const fromSession = sessionString(session, "token");
  if (fromSession.length > 0) return fromSession;
  return tokenFromCreds(ctx);
}
function buildAuthEnvelope(ctx) {
  const session = readSessionContext(ctx);
  return {
    ...PAYBOX_AUTH_ENVELOPE_DEFAULTS,
    uuid: sessionString(session, "deviceId16Hex"),
    uId: sessionString(session, "uId"),
    access_token: resolveToken(ctx),
    signature: ""
  };
}
var PayBoxAuthEnvelope_default = buildAuthEnvelope;

// src/Scrapers/Pipeline/Banks/PayBox/scrape/PayBoxBootstrap.ts
var HMAC_KEY_LEN = 32;
var EXCHANGE_KEY_PAD_CHAR = "a";
function getKeyVars(ctx) {
  return { auth: PayBoxAuthEnvelope_default(ctx) };
}
function contentHasTsKey(body) {
  const content = body.content;
  const obj = content !== null && typeof content === "object" ? content : void 0;
  return typeof obj?.tsKey === "string";
}
function readContent(body) {
  if (contentHasTsKey(body)) return body.content;
  return body;
}
function describeShape(body) {
  const code = typeof body.code === "number" ? String(body.code) : "n/a";
  const keys = Object.keys(body).join(",");
  return `code=${code} keys=[${keys}]`;
}
function missingKeyMaterial(body) {
  const shape = describeShape(body);
  return fail("GENERIC" /* Generic */, `getKey missing key material (${shape})`);
}
function readString(src, key) {
  const value = src[key];
  return typeof value === "string" ? value : "";
}
function readPhone(ctx) {
  const raw = ctx.credentials;
  return raw?.phoneNumber ?? "";
}
function toDigitsOnly(phone) {
  return phone.replaceAll(/\D+/g, "");
}
function buildExchangeKeyArgs(seed) {
  return { seed, salt: KEY_EXCHANGE_SALT, length: HMAC_KEY_LEN, padChar: EXCHANGE_KEY_PAD_CHAR };
}
function deriveHmacKey(m) {
  const digits = toDigitsOnly(m.phone);
  const dash = formatPhoneNumber(digits, "international-dash");
  if (!isOk(dash)) return dash;
  const args = buildExchangeKeyArgs(dash.value);
  const keyBytes = deriveExchangeKey(args);
  return decryptExchangedHmacKey({ ciphertextB64: m.tsKey, ivHex: m.tsIv, keyBytes });
}
function buildPatch(hmacKey) {
  return {
    [HMAC_KEY_SLOT]: hmacKey.toString("hex"),
    [HMAC_SIGNER_SLOT]: PAYBOX_HMAC_HEADER_SIGNER
  };
}
function extractHmacKeyPatch(args) {
  const content = readContent(args.body);
  const tsKey = readString(content, "tsKey");
  const tsIv = readString(content, "tsIv");
  if (tsKey === "" || tsIv === "") return missingKeyMaterial(args.body);
  const key = deriveHmacKey({ phone: readPhone(args.ctx), tsKey, tsIv });
  if (!isOk(key)) return key;
  const patch = buildPatch(key.value);
  return succeed(patch);
}

// src/Scrapers/Pipeline/Banks/PayBox/scrape/PayBoxResultGuard.ts
var PAYBOX_DEGRADED_SCRAPE_MSG = "PayBox scrape returned zero transactions while the balance fetch fell back to its default, so a rejected request cannot be told apart from a genuinely empty page.";
var PAYBOX_POLICY = ResultGuardPolicy_default({
  failOnDegradedEmpty: true,
  degradedEmptyMessage: PAYBOX_DEGRADED_SCRAPE_MSG
});
function payBoxResultGuard(summary) {
  return PAYBOX_POLICY(summary);
}
var PayBoxResultGuard_default = payBoxResultGuard;

// src/Scrapers/Pipeline/Banks/PayBox/scrape/PayBoxShapeHelpers.ts
function extractAccountsFromSessionContext(args) {
  const uId = args.sessionContext.uId;
  if (typeof uId !== "string" || uId.length === 0) return [];
  return [{ accountNumber: uId }];
}
function accountNumberOf9(acct) {
  return acct.accountNumber;
}
function customerVars3() {
  return {};
}
function balanceVars5() {
  return {};
}
function balanceExtract7(body) {
  const resp = body;
  return resp.content?.userFunds?.balance ?? 0;
}

// src/Scrapers/Pipeline/Banks/PayBox/scrape/PayBoxShapeMap.ts
var WALLET_TXN_TYPE = "normal" /* Normal */;
var DEBIT_TYPES = /* @__PURE__ */ new Set([
  "pay",
  "purchase",
  "groupBalanceUp",
  "userBalanceDown",
  "withdrawCreated",
  "withdrawCompleted",
  "externalPayment",
  "tap"
]);
var CREDIT_SUBTYPES = /* @__PURE__ */ new Set(["interestIncome", "loanIncome"]);
function isDebit(raw) {
  const subType = typeof raw.subType === "string" ? raw.subType : "";
  if (CREDIT_SUBTYPES.has(subType)) return false;
  const type = typeof raw.type === "string" ? raw.type : "";
  return DEBIT_TYPES.has(type);
}
function signedAmount(raw) {
  const magnitude = typeof raw.amt === "number" ? Math.abs(raw.amt) : 0;
  return isDebit(raw) ? -magnitude : magnitude;
}
var STATE_STATUS = /* @__PURE__ */ new Map([
  ["clearance", "completed" /* Completed */],
  ["refund", "completed" /* Completed */],
  ["filtered", "pending" /* Pending */],
  ["rejected", "pending" /* Pending */]
]);
function statusOf2(raw) {
  const state = typeof raw.state === "string" ? raw.state : "";
  return STATE_STATUS.get(state) ?? "completed" /* Completed */;
}
function dateOf(raw) {
  const parsed = new Date(raw.ts ?? 0);
  const ms = parsed.getTime();
  const stamp = Number.isFinite(ms) ? parsed : /* @__PURE__ */ new Date(0);
  return stamp.toISOString();
}
function firstNonBlank(candidates) {
  const hit = candidates.find((v) => typeof v === "string" && v.trim() !== "");
  return typeof hit === "string" ? hit : "";
}
function isBlankString(value) {
  return typeof value === "string" && value.trim() === "";
}
function walletRowId(raw) {
  return firstNonBlank([raw.transactionId, raw._id]);
}
function withoutBlanks(raw) {
  const kept = Object.entries(raw).filter(([, v]) => !isBlankString(v));
  return Object.fromEntries(kept);
}
function aliasHit(searchable, alias) {
  const hits = findAllFieldValues(searchable, [alias]);
  return firstNonBlank(hits);
}
function aliasDescription(raw) {
  const searchable = withoutBlanks(raw);
  const perAlias = ScrapeFieldMappings_default.description.map((alias) => aliasHit(searchable, alias));
  return firstNonBlank(perAlias);
}
function displayOf(raw) {
  const primary = firstNonBlank([raw.merchantName, raw.text]);
  const description = primary === "" ? aliasDescription(raw) : primary;
  return {
    description,
    memo: firstNonBlank([raw.comment, raw.userComment])
  };
}
function moneyOf(raw) {
  const amount = signedAmount(raw);
  return {
    chargedAmount: amount,
    originalAmount: amount,
    originalCurrency: raw.transactionCurrency ?? "ILS"
  };
}
function rowHeaderOf(raw) {
  const date = dateOf(raw);
  return { identifier: walletRowId(raw), date, processedDate: date };
}
function mapWalletTxn(raw) {
  return {
    ...rowHeaderOf(raw),
    ...displayOf(raw),
    ...moneyOf(raw),
    status: statusOf2(raw),
    type: WALLET_TXN_TYPE
  };
}

// src/Scrapers/Pipeline/Banks/PayBox/scrape/PayBoxWalletPagination.ts
var WALLET_PAGE_CAP = 24;
var WALLET_TS_FIRST = "null";
function walletCursorOf(cursor) {
  if (cursor !== false) return cursor;
  return { ts: WALLET_TS_FIRST, page: 0 };
}
function keyOrdered(value) {
  if (Array.isArray(value)) return value.map(keyOrdered);
  if (value === null || typeof value !== "object") return value;
  const record = value;
  const entries = Object.entries(record);
  entries.sort(([a], [b]) => a.localeCompare(b));
  const ordered = entries.map(([key, val]) => [key, keyOrdered(val)]);
  return Object.fromEntries(ordered);
}
function rowFingerprint(raw) {
  const ordered = keyOrdered(raw);
  return JSON.stringify(ordered);
}
function rowIdentity(raw) {
  const txn = mapWalletTxn(raw);
  const id = String(txn.identifier ?? "");
  return id === "" ? rowFingerprint(raw) : id;
}
function olderTs(acc, ts) {
  if (acc === "") return ts;
  return parseTs(ts) < parseTs(acc) ? ts : acc;
}
var ISO_TS = /^\d{4}-\d{2}-\d{2}T/u;
function parseTs(ts) {
  if (typeof ts !== "string" || !ISO_TS.test(ts)) return Number.NaN;
  return Date.parse(ts);
}
function isParsableTs(ts) {
  const parsed = parseTs(ts);
  return !Number.isNaN(parsed);
}
function lastParsableTs(items) {
  const stamps = items.map((row) => row.ts);
  const usable = stamps.filter((ts) => isParsableTs(ts));
  return usable.reduce((acc, ts) => olderTs(acc, ts), "");
}
function isAmbiguousTs(ts, boundaryMs) {
  const parsed = parseTs(ts);
  return Number.isNaN(parsed) || parsed === boundaryMs;
}
function ambiguousIds(served, boundaryTs) {
  const boundaryMs = parseTs(boundaryTs);
  const edge = served.filter((row) => isAmbiguousTs(row.ts, boundaryMs));
  return edge.map(rowIdentity);
}
function walletStop(termination) {
  return { nextCursor: false, termination };
}
function emptyFreshStop(servedCount) {
  if (servedCount === 0) return walletStop("exhausted");
  return walletStop("cursorRepeat");
}
function walletAdvance(args) {
  if (args.fresh.length === 0) return emptyFreshStop(args.served.length);
  if (args.prev.page + 1 >= WALLET_PAGE_CAP) return walletStop("pageCeiling");
  const oldest = lastParsableTs(args.fresh);
  if (oldest === "" || oldest === args.prev.ts) return walletStop("cursorRepeat");
  const seenIds = ambiguousIds(args.served, oldest);
  return { nextCursor: { ts: oldest, page: args.prev.page + 1, seenIds } };
}
function nextWalletCursor(prev, fresh, served) {
  return walletAdvance({ prev, fresh, served }).nextCursor;
}
function isFreshRow(raw, boundaryMs, seen) {
  const identity = rowIdentity(raw);
  if (seen.has(identity)) return false;
  const parsed = parseTs(raw.ts);
  return Number.isNaN(parsed) || parsed <= boundaryMs;
}
function dropCoveredRows(cursor, raws) {
  const boundaryMs = Date.parse(cursor.ts);
  if (cursor.page === 0 || Number.isNaN(boundaryMs)) return raws;
  const seen = new Set(cursor.seenIds ?? []);
  return raws.filter((raw) => isFreshRow(raw, boundaryMs, seen));
}
var PayBoxWalletPagination_default = Object.freeze({
  dropCoveredRows,
  nextWalletCursor,
  walletAdvance,
  walletCursorOf
});

// src/Scrapers/Pipeline/Banks/PayBox/scrape/PayBoxShapeTxns.ts
function walletCursorOf2(cursor) {
  return PayBoxWalletPagination_default.walletCursorOf(cursor);
}
function dropCoveredRows2(cursor, raws) {
  return PayBoxWalletPagination_default.dropCoveredRows(cursor, raws);
}
var TXNS_URL_TAG = () => "data.getUserHistory";
function txnsVars8(_acct, cursor, ctx) {
  const walletCursor = walletCursorOf2(cursor);
  return { auth: PayBoxAuthEnvelope_default(ctx), ts: walletCursor.ts };
}
function readContent2(resp) {
  const content = resp.content;
  if (content === null || typeof content !== "object") return {};
  return content;
}
function servedRows(body) {
  const rawNc = readContent2(body).nc;
  return Array.isArray(rawNc) ? rawNc : [];
}
function refusalNameOf(body) {
  const name = body.name;
  if (body.content !== void 0 || typeof name !== "string") return "";
  return name;
}
function assertPageBody(body) {
  const refusal2 = refusalNameOf(body);
  if (refusal2.length > 0) {
    const why = `PayBox transactions request was refused (${refusal2});`;
    throw new ScraperError(`${why} no page was returned.`);
  }
  return body;
}
function readServedRows(body) {
  const pageBody = assertPageBody(body);
  return servedRows(pageBody);
}
function txnsExtractPage9(args) {
  const served = readServedRows(args.body);
  const cursor = walletCursorOf2(args.cursor);
  const raws = dropCoveredRows2(cursor, served);
  const mapped = raws.map(mapWalletTxn);
  const advance3 = PayBoxWalletPagination_default.walletAdvance({ prev: cursor, fresh: raws, served });
  return { items: mapped, ...advance3 };
}

// src/Scrapers/Pipeline/Banks/PayBox/scrape/PayBoxShape.ts
var PAYBOX_SHAPE = {
  stepName: "PayBoxScrape",
  signer: PAYBOX_SCRAPE_SIGNER,
  secrets: PAYBOX_SECRETS,
  accountNumberOf: accountNumberOf9,
  bootstrap: {
    urlTag: "data.getKey",
    buildVars: getKeyVars,
    extractPatch: extractHmacKeyPatch
  },
  customer: {
    skipFetch: true,
    buildVars: customerVars3,
    extractAccounts: extractAccountsFromSessionContext
  },
  balance: {
    urlTag: "data.sync",
    skipFetch: true,
    buildVars: balanceVars5,
    extract: balanceExtract7,
    fallbackOnFail: 0
  },
  transactions: {
    urlTag: TXNS_URL_TAG,
    buildVars: txnsVars8,
    extractPage: txnsExtractPage9,
    windowNarrowing: "providerCursor"
  },
  resultGuard: PayBoxResultGuard_default
};
var PayBoxShape_default = PAYBOX_SHAPE;

// src/Scrapers/Pipeline/Banks/Pepper/scrape/PepperShapeHelpers.ts
var PEPPER_SUPPORTED_ACCOUNT_CATEGORIES = ["Ils"];
function isSupportedAccount(acct) {
  const category = acct.accountCategory;
  if (typeof category !== "string") return true;
  if (category.trim().length === 0) return true;
  const supported = PEPPER_SUPPORTED_ACCOUNT_CATEGORIES;
  return supported.includes(category);
}
function discoveredAccountsOf(args) {
  const resp = args.body;
  const customers = resp.userDataV2?.getUserDataV2?.customerAndAccounts ?? [];
  return customers.flatMap((c) => c.accounts ?? []);
}
function extractAccounts7(args) {
  const discovered = discoveredAccountsOf(args);
  return discovered.filter(isSupportedAccount);
}
function countDiscovered(args) {
  const discovered = discoveredAccountsOf(args);
  return discovered.length;
}
function accountNumberOf10(acct) {
  return acct.accountNumber ?? acct.accountId;
}
function balanceIsAbsent3(body) {
  const resp = body;
  const figure = resp.accounts?.balance?.currentBalance;
  return typeof figure !== "number";
}
function balanceExtract8(body) {
  const resp = body;
  return resp.accounts?.balance?.currentBalance ?? 0;
}
function balanceVars6(acct) {
  return { accountId: acct.accountId };
}
function customerVars4() {
  return {};
}

// src/Scrapers/Pipeline/Banks/Pepper/scrape/PepperShapeTxns.ts
var ISO_DATE_FMT = "YYYY-MM-DD";
var PAGE_SIZE2 = 100;
var FIRST_PAGE2 = 1;
function windowOf(ctx) {
  const from = bankMomentOfInstant(ctx.options.startDate).format(ISO_DATE_FMT);
  const windowEnd = ScrapeWindowEnd_default(ctx);
  const to = bankMomentOfInstant(windowEnd).format(ISO_DATE_FMT);
  return { from, to };
}
function pageNumberOf(cursor) {
  if (cursor === false) return FIRST_PAGE2;
  return cursor;
}
function txnsVars9(acct, cursor, ctx) {
  const window = windowOf(ctx);
  const pageNumber = pageNumberOf(cursor);
  const { accountId: accountId2 } = acct;
  return { accountId: accountId2, from: window.from, to: window.to, pageNumber, pageCount: PAGE_SIZE2 };
}
function isLastPage(rows, page, total) {
  if (rows === 0) return true;
  if (rows < PAGE_SIZE2) return true;
  return page * PAGE_SIZE2 >= total;
}
function nextCursorOf3(isDone, page) {
  if (isDone) return false;
  return page + 1;
}
function mergeRows(osh) {
  const posted = osh?.transactions ?? [];
  const pending = osh?.pendingTransactions ?? [];
  return [...posted, ...pending];
}
function advanceOshCursor(rowCount, cursor, osh) {
  const page = pageNumberOf(cursor);
  const total = osh?.totalCount ?? 0;
  const isDone = isLastPage(rowCount, page, total);
  return nextCursorOf3(isDone, page);
}
function txnsExtractPage10(args) {
  const resp = args.body;
  const osh = resp.accounts?.oshTransactionsNew;
  const rows = mergeRows(osh);
  const nextCursor = advanceOshCursor(rows.length, args.cursor, osh);
  return { items: rows, nextCursor };
}

// src/Scrapers/Pipeline/Banks/Pepper/scrape/PepperShape.ts
var APP_VERSION = "11.5.1-202603051858";
var PEPPER_CLIENT_ID = randomUUID();
var IL_COUNTRY_CODE2 = "972";
function userIdOf(ctx) {
  const creds = ctx.credentials;
  const candidate = creds.phoneNumber;
  const raw = typeof candidate === "string" ? candidate : "";
  if (raw.startsWith(IL_COUNTRY_CODE2)) return raw.slice(IL_COUNTRY_CODE2.length);
  return raw;
}
function dynamicHeaders(queryname) {
  return (ctx) => ({
    queryname,
    "x-pepper-id": PEPPER_CLIENT_ID,
    "x-user-id": userIdOf(ctx),
    appversion: APP_VERSION,
    "x-transaction-id": randomUUID()
  });
}
var PEPPER_SHAPE = {
  stepName: "PepperScrape",
  accountNumberOf: accountNumberOf10,
  customer: {
    buildVars: customerVars4,
    extractAccounts: extractAccounts7,
    countDiscovered,
    extraHeaders: dynamicHeaders("UserDataV2")
  },
  balance: {
    buildVars: balanceVars6,
    extract: balanceExtract8,
    isAbsent: balanceIsAbsent3,
    // A rejected balance call must not discard a scrape whose transactions are
    // already in hand (issue #550). Pepper HAS a real figure, so no number
    // would be honest here — the account is published without a balance.
    fallbackOnFail: BALANCE_UNKNOWN,
    extraHeaders: dynamicHeaders("fetchAccountBalance")
  },
  transactions: {
    buildVars: txnsVars9,
    extractPage: txnsExtractPage10,
    windowNarrowing: "windowEnd",
    extraHeaders: dynamicHeaders("Transactions")
  }
};
var PepperShape_default = PEPPER_SHAPE;

// src/Scrapers/Pipeline/Banks/VisaCal/scrape/VisaCalShapeHelpers.ts
var CAL_API = "https://api-cc.cal-online.co.il";
var CAL_WEB_SITE_ID = "09031987-273E-2311-906C-8AF85B17C8D9";
function toCard3(c) {
  const cardUniqueId = c.cardUniqueId ?? "";
  return { cardUniqueId, displayNumber: c.last4Digits ?? cardUniqueId };
}
function extractCards2(args) {
  const resp = args.body;
  const rows = resp.result?.cards ?? [];
  return rows.map(toCard3);
}
function accountNumberOf11(card) {
  return card.displayNumber;
}
function customerVars5() {
  return { tokenGuid: "" };
}
function customerUrl5() {
  return literalUrl(`${CAL_API}/Authentication/api/account/init`);
}

// src/Scrapers/Pipeline/Banks/VisaCal/scrape/VisaCalShapeBalance.ts
var NO_NEXT_DEBIT2 = 0;
var CAL_OK = 1;
function isRecord11(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isFrame(value) {
  return isRecord11(value) && typeof value.cardUniqueId === "string";
}
function framesOf(group) {
  if (group === void 0 || group === null) return [];
  if (!isRecord11(group)) return false;
  const frames = group.accountLevelFrames;
  if (frames === void 0) return [];
  if (!Array.isArray(frames) || !frames.every(isFrame)) return false;
  return frames;
}
function balanceVars7(card) {
  return { cardsForFrameData: [{ cardUniqueId: card.cardUniqueId }] };
}
function balanceUrl5() {
  return literalUrl(`${CAL_API}/Frames/api/Frames/GetTotalFrameStatus`);
}
function ownFramesOf(resp, card) {
  if (!isRecord11(resp) || !isRecord11(resp.result)) return false;
  const cal = framesOf(resp.result.calIssuedCards);
  const bank = framesOf(resp.result.bankIssuedCards);
  if (cal === false || bank === false) return false;
  const frames = [...cal, ...bank];
  return frames.filter((frame) => frame.cardUniqueId === card.cardUniqueId);
}
function isFigure2(value) {
  return typeof value === "number" && Number.isFinite(value);
}
function isConfirmed(resp) {
  if (!isRecord11(resp)) return false;
  if (resp.statusCode !== CAL_OK) return false;
  return isRecord11(resp.result);
}
function balanceIsAbsent4(body, card) {
  const resp = body;
  if (!isConfirmed(resp)) return true;
  return ownFramesOf(resp, card) === false;
}
function nextTotalDebitOf(body, card) {
  const own = ownFramesOf(body, card);
  if (own === false) return NO_NEXT_DEBIT2;
  const figure = own.map((frame) => frame.nextTotalDebit).find(isFigure2);
  return figure ?? NO_NEXT_DEBIT2;
}

// src/Scrapers/Pipeline/Banks/VisaCal/scrape/VisaCalShapeTxns.ts
var OPEN_CYCLE_MONTHS = 1;
function validatePlan(ctx) {
  return validateCardIssuerPlan(ctx, OPEN_CYCLE_MONTHS);
}
function txnsVars10(card, cursor, ctx) {
  const offset = offsetOf(cursor);
  const m = monthAt(ctx, offset);
  const monthNum = m.month() + 1;
  const yearNum = m.year();
  return { cardUniqueId: card.cardUniqueId, month: String(monthNum), year: String(yearNum) };
}
function txnsUrl6() {
  return literalUrl(`${CAL_API}/Transactions/api/transactionsDetails/getCardTransactionsDetails`);
}
function dayTxns(d) {
  return d.transactions ?? [];
}
function accountDebitDays(a) {
  return [...a.debitDates ?? [], ...a.immidiateDebits?.debitDays ?? []];
}
function accountTxns(a) {
  return accountDebitDays(a).flatMap(dayTxns);
}
function flattenTxns(resp) {
  return (resp.result?.bankAccounts ?? []).flatMap(accountTxns);
}
function txnsExtractPage11(args) {
  const resp = args.body;
  const rows = flattenTxns(resp);
  const offset = offsetOf(args.cursor);
  const ceiling = lastOffset(args.ctx, OPEN_CYCLE_MONTHS);
  const nextCursor = nextCursorOf(offset, ceiling);
  return { items: rows, nextCursor };
}

// src/Scrapers/Pipeline/Banks/VisaCal/scrape/VisaCalShape.ts
function jsonHeaders() {
  return {
    "content-type": "application/json",
    accept: "application/json",
    "x-site-id": CAL_WEB_SITE_ID
  };
}
var VISACAL_SHAPE = {
  stepName: "VisaCalScrape",
  accountNumberOf: accountNumberOf11,
  // A card issuer: charges arrive positive and the mapper flips them.
  isCardIssuer: true,
  customer: {
    buildVars: customerVars5,
    extractAccounts: extractCards2,
    urlTag: customerUrl5,
    method: "POST",
    extraHeaders: jsonHeaders
  },
  balance: {
    buildVars: balanceVars7,
    // CAL publishes a real figure, so an unconfirmed or malformed reply is
    // unknown, not 0.
    isAbsent: balanceIsAbsent4,
    extract: nextTotalDebitOf,
    // A failed frames call keeps the cards and their transactions and
    // publishes no balance, rather than a 0 the bank never sent.
    fallbackOnFail: BALANCE_UNKNOWN,
    urlTag: balanceUrl5,
    method: "POST",
    extraHeaders: jsonHeaders
  },
  transactions: {
    buildVars: txnsVars10,
    extractPage: txnsExtractPage11,
    validatePlan,
    windowNarrowing: "periodEnumeration",
    urlTag: txnsUrl6,
    method: "POST",
    extraHeaders: jsonHeaders
  }
};
var VisaCalShape_default = VISACAL_SHAPE;

// src/Scrapers/Pipeline/Banks/Yahav/bancs/BancsShape.ts
function asRecord(v) {
  if (v === null || typeof v !== "object") return {};
  return v;
}
function descend(cur, key) {
  return asRecord(cur)[key];
}
function getIn(root, path5) {
  return path5.reduce((cur, key) => descend(cur, key), root);
}
function isNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}
function isStr(v) {
  return typeof v === "string";
}
var CURRENT_BALTYPE = "CURRENT";
function isRecord12(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function isCurrentBalType(entry) {
  return getIn(entry, ["BalType", "CDE"]) === CURRENT_BALTYPE;
}
function hasCalendarDate(root, field) {
  const parts = ["Year", "Month", "Day"].map((k) => getIn(root, [field, k]));
  return parts.every(isNum);
}
function isBancsTxnRecord(root) {
  if (!hasCalendarDate(root, "OrigDt")) return false;
  const amount = getIn(root, ["TotalCurAmt", "Amt", "Value"]);
  return isStr(amount);
}

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavAccountExtract.ts
var MAX_REF_LENGTH = 2048;
var FIRST_PRINTABLE = 32;
var NUMBER_PATH = ["AcctIds", "BANKACCOUNTID"];
function yahavEntities(body) {
  const entities = getIn(body, ["Payload", "DataEntity"]);
  if (!Array.isArray(entities)) return [];
  return entities.filter(isRecord12);
}
function isPrintable(char) {
  const code = char.codePointAt(0);
  return code !== void 0 && code >= FIRST_PRINTABLE;
}
function isRefText(value) {
  if (typeof value !== "string") return false;
  if (value.length === 0 || value.length > MAX_REF_LENGTH) return false;
  const printable = Array.from(value, isPrintable);
  return printable.every(Boolean);
}
function yahavRefOf(id, iorId) {
  if (!isRefText(id) || !isRefText(iorId)) return false;
  return { id, iorId };
}
function isDdaIls(account) {
  const type = getIn(account, ["Type", "CDE"]);
  const currency = getIn(account, ["Currency", "Code", "CDE"]);
  return type === "DDA" && currency === "ILS";
}
function numberIn(identifier) {
  if (!isRecord12(identifier)) return "";
  const number = getIn(identifier, NUMBER_PATH);
  return typeof number === "string" ? number : "";
}
function numbersAgree(sent, known) {
  return sent === "" || known === "" || sent === known;
}
function toAcct6(account) {
  const id = getIn(account, ["AccountId", "Id", "Id"]);
  const iorId = getIn(account, ["AccountId", "iorId"]);
  const ref = yahavRefOf(id, iorId);
  if (ref === false) return false;
  const number = numberIn(account.AccountId);
  return number === "" ? ref : { ...ref, number };
}
function accountsOf(body) {
  const accounts = yahavEntities(body).map((entity) => entity.Account);
  return accounts.filter(isRecord12);
}
function extractYahavAccounts(args) {
  const current = accountsOf(args.body).filter(isDdaIls);
  const accts = current.map(toAcct6);
  return accts.filter((acct) => acct !== false);
}
function countYahavAccounts(args) {
  return accountsOf(args.body).length;
}
function isYahavAccountOf(identifier, acct) {
  if (!isRecord12(identifier)) return false;
  const id = getIn(identifier, ["Id", "Id"]);
  const sent = numberIn(identifier);
  return id === acct.id && numbersAgree(sent, acct.number ?? "");
}

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavNativePayloads.ts
var MIN_CATEGORY = Object.freeze(["min"]);
function yahavArchetype(version) {
  return { Ver: version, isArchetype: true };
}
function yahavInquiry(entity, rest) {
  return { Ver: "MessagePayload_1.0.0", Operation: "INQ", DataEntity: [entity], ...rest };
}
function yahavPortfolioRefs(portfolio) {
  const type = { CDE: "PORTFOLIOIDENTIFIERIORID", DISP: "PortfolioIdentifierIORID" };
  return [{ Ver: "ReferenceData_1.0.0", Id: portfolio.iorId, Type: type }];
}
var ILS_CURRENCY = Object.freeze({ ...yahavArchetype("Currency_1.0.0"), Code: { CDE: "ILS" } });
var ACCOUNT_FILTERS = Object.freeze([
  {
    Ver: "ANDFilter_1.0.0",
    Filters: [
      { Ver: "AccountListFilter_1.0.0", Type: { CDE: "DDA" }, Operator: "EQUAL" },
      { Ver: "AccountListFilter_1.0.0", Operator: "EQUAL", Currency: ILS_CURRENCY }
    ]
  }
]);
function yahavProfilePayload() {
  const entity = {
    ...yahavArchetype("CustomerUser_1.0.0"),
    CustHostMap: { "1": yahavArchetype("PersonCustomer_1.0.0") },
    UserId: yahavArchetype("Identifier_1.0.0"),
    VerifictnId: yahavArchetype("StringVerificationIdentifier_1.0.0")
  };
  return yahavInquiry(entity, { Category: MIN_CATEGORY });
}
function yahavPortfoliosPayload() {
  const portfolio = {
    ...yahavArchetype("Portfolio_1.0.0"),
    Id: yahavArchetype("PortfolioIdentifier_1.0.0")
  };
  const relation = yahavArchetype("CustomerPortfolioRelationship_1.0.0.BY.1.0");
  return yahavInquiry({ ...relation, Prtflio: portfolio }, { Category: MIN_CATEGORY });
}
function yahavAccountsPayload(portfolio) {
  const ids = { PortFoId: { INTERNALIDENTIFIER: "" }, iorId: portfolio.iorId, Id: portfolio.id };
  const id = { Ver: "PortfolioIdentifier_1.0.0", ...ids };
  const relation = yahavArchetype("PortfolioAccountRelationship_1.0.0");
  const owner = { ...yahavArchetype("Portfolio_1.0.0"), Id: id };
  const entity = { ...relation, Id: yahavArchetype("Identifier_1.0.0"), Prtflio: owner };
  const refs = yahavPortfolioRefs(portfolio);
  return yahavInquiry(entity, { RefDataList: refs, Filters: ACCOUNT_FILTERS });
}

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavNativePayloadsAccount.ts
var BALANCE_LIST = Object.freeze([
  {
    ...yahavArchetype("AccountBalance_1.0.0"),
    CurrAmt: { ...yahavArchetype("CurrencyAmount_1.0.0"), Amt: yahavArchetype("Amount_1.0.0") }
  }
]);
function accountId(account) {
  const id = { Ver: "Identifier_1.0.0", Id: account.id };
  const head = { Ver: "AccountIdentifier_1.0.0", AcctIds: { BANKACCOUNTID: "" } };
  return { ...head, Id: id, iorId: account.iorId };
}
function dayFilter(day, operator) {
  const date = { Ver: "Date_1.0.0", Year: day.year, Month: day.month, Day: day.day };
  return { Ver: "TransactionListFilter_1.0.0", OrigDt: date, Operator: operator };
}
function ddaBalanceEntity(account) {
  const kind = { Ver: "DemandDepositAccount_1.0.0", Type: { CDE: "DDA" }, Currency: ILS_CURRENCY };
  const terms = { Use: { CDE: "BUSINESS" }, OpenDt: yahavArchetype("Date_1.0.0") };
  const id = accountId(account);
  return { ...kind, ...terms, BalanceList: BALANCE_LIST, AccountId: id };
}
function yahavBalancePayload(refs) {
  const entity = ddaBalanceEntity(refs.account);
  const portfolioRefs = yahavPortfolioRefs(refs.portfolio);
  return yahavInquiry(entity, { RefDataList: portfolioRefs });
}
function yahavTxnsPayload(args) {
  const from = dayFilter(args.from, "GREATERTHANOREQUAL");
  const to = dayFilter(args.to, "LESSTHANOREQUAL");
  const entity = { Ver: "Transaction_1.0.0", AccountId: accountId(args.account) };
  const refs = yahavPortfolioRefs(args.portfolio);
  const filters = [{ Ver: "ANDFilter_1.0.0", Filters: [from, to] }];
  const rest = { Category: ["CURRENT_ACCOUNT"], RefDataList: refs, Filters: filters };
  return yahavInquiry(entity, rest);
}

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavNativeEnvelopeStatic.ts
var PRODUCT = "Retail Internet Banking";
var IDENTIFIER = Object.freeze({ Ver: "Identifier_1.0.0" });
var APP_COMPONENT = Object.freeze({
  Ver: "ApplicationComponent_1.0.0",
  Nam: PRODUCT,
  AppCompVer: YAHAV_APP_VER,
  Typ: { CDE: "WEBPACKAGE", DISP: "WEBPACKAGE" }
});
var CLIENT_APP = Object.freeze({
  Ver: "Application_1.0.0",
  Nam: PRODUCT,
  ApVer: YAHAV_APP_VER,
  ComptLst: { Ver: "ApplicationComponentList_1.0.0", AppCompLst: [APP_COMPONENT] },
  Typ: { CDE: "WEBAPP", DISP: "WebApp" },
  CdngLng: "Hybrid",
  TrgtOS: { CDE: "WINDOWS", DISP: "WINDOWS" }
});
var NATIVE_VERSIONS = Object.freeze({
  AppVer: YAHAV_APP_VER,
  EnvVer: YAHAV_ENVELOPE_VER,
  APIVer: YAHAV_API_VER,
  SessionId: "sessionId",
  FiId: IDENTIFIER
});
var NATIVE_CHANNEL = Object.freeze({
  Device: {
    Ver: "Device_1.0.0",
    DeviceId: { Ver: "DeviceIdentifier_1.0.0" },
    Type: { CDE: "HOMECOMPUTER", DISP: "Home Computer" },
    OperatingSystem: { Ver: "OperatingSystem_1.0.0", Name: "Win32" }
  },
  Locale: { CDE: "IW_IL", DISP: "Hebrew Israel" },
  ProxyApp: { Ver: "ProxyApp_1.0.0", UserAgent: YAHAV_NATIVE_UA },
  ClientApp: CLIENT_APP,
  UIID: { Ver: "UIIDomain_1.0.0" },
  DgtlTxnId: IDENTIFIER
});
var NATIVE_EMPTY_SECTOKEN = Object.freeze({
  Ver: "SecurityToken_1.0.0",
  isArchetype: false,
  Token: []
});
var LOGIN_CREDENTIAL = Object.freeze({
  Ver: "LoginUserCredentials_1.0.0",
  PrimaryVerData: {
    Ver: "SMSessionVerificationData_1.0.0",
    isArchetype: true,
    SMSession: { Ver: "Secret_1.0.0", isArchetype: true }
  },
  VerId: {
    Ver: "StringVerificationIdentifier_1.0.0",
    NAME: ".",
    UserId: {
      Ver: "UserIdentifier_1.0.0",
      isArchetype: false,
      ObjId: YAHAV_CREDENTIAL.objectId,
      UserStatus: { CDE: "ACTIVE", DISP: "ACTIVE" }
    }
  },
  CredScope: { CDE: "LOGIN", DISP: "LOGIN" },
  DomainAddr: [
    {
      Ver: "DomainAddress_1.0.0",
      isArchetype: false,
      PlatformId: YAHAV_CREDENTIAL.platformId,
      AppId: YAHAV_CREDENTIAL.applicationId
    }
  ]
});
var NATIVE_LOGIN_PAYLOAD = Object.freeze({
  Ver: "MessagePayload_1.0.0",
  DataEntity: [LOGIN_CREDENTIAL],
  Operation: "VLD",
  Category: ["min"]
});

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavNativeEnvelope.ts
var MINUTES_PER_HOUR = 60;
function positiveZero(value) {
  return value === 0 ? 0 : value;
}
function timeZoneBlock(inZone) {
  const westMinutes = -inZone.utcOffset();
  const wholeHours = Math.trunc(westMinutes / MINUTES_PER_HOUR);
  const hours = positiveZero(wholeHours);
  const minutes = positiveZero(westMinutes % MINUTES_PER_HOUR);
  return { Ver: "TimeZone_1.0.0", UTCOffsetHour: hours, UTCOffsetMinute: minutes, Abbr: "UTC" };
}
function calendarParts(utcClock) {
  return { Day: utcClock.date(), Month: utcClock.month() + 1, Year: utcClock.year() };
}
function clockParts(utcClock) {
  const time = { Hour: utcClock.hour(), Minute: utcClock.minute(), Second: utcClock.second() };
  return { ...time, Fraction: utcClock.millisecond() };
}
function timeStampBlock(now) {
  const inZone = bankMomentOfInstant(now);
  const utcClock = inZone.clone().utc();
  const zone = { Ver: "DateTime_1.0.0", Timezone: timeZoneBlock(inZone) };
  const dateTime = { ...zone, ...calendarParts(utcClock), ...clockParts(utcClock) };
  return { Ver: "Timestamp_1.0.0", Dttime: dateTime };
}
function yahavEnvelope(path5, now) {
  const head = { Ver: YAHAV_ENVELOPE_VER, Resource: `${YAHAV_NATIVE_ORIGIN}${path5}` };
  const ms = now.getTime();
  const stamp = timeStampBlock(now);
  const tail = { MsgId: String(ms), TimeStamp: stamp, SecToken: NATIVE_EMPTY_SECTOKEN };
  return { ...head, ...NATIVE_VERSIONS, ...NATIVE_CHANNEL, ...tail };
}
function yahavLoginBody(now) {
  const envelope = yahavEnvelope(YAHAV_BANCS_PATHS.login, now);
  return { ...envelope, Payload: NATIVE_LOGIN_PAYLOAD };
}
function yahavReadBody(args) {
  const envelope = yahavEnvelope(args.path, args.now);
  const session = { SecToken: args.state.security, csrfTkn: args.state.csrf };
  return { ...envelope, ...session, Payload: args.payload };
}

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavNativeHeaders.ts
function yahavNativeHeaders(args) {
  return {
    ...YAHAV_NATIVE_HEADERS,
    request_path: args.path,
    JESESSIONID: args.session,
    "X-XSRF-TOKEN": args.xsrf,
    "mag-identifier": args.mag
  };
}
var YahavNativeHeaders_default = yahavNativeHeaders;

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavShapeHelpers.ts
var SCRAPE_LABEL2 = "YahavScrape";
var YAHAV_SESSION_KEYS = Object.freeze({
  security: "security",
  csrf: "csrf",
  session: "session",
  xsrf: "xsrf",
  portfolioId: "portfolioId",
  portfolioIorId: "portfolioIorId",
  mag: "mag"
});
function yahavSessionOf(ctx) {
  const mediator = ApiMediatorAccessor_default(ctx, SCRAPE_LABEL2);
  if (!isOk(mediator)) return {};
  return mediator.value.getSessionContext();
}
function sessionText(session, key) {
  const value = session[key];
  return typeof value === "string" ? value : "";
}
function yahavPortfolioOf(ctx) {
  const session = yahavSessionOf(ctx);
  const id = sessionText(session, YAHAV_SESSION_KEYS.portfolioId);
  const iorId = sessionText(session, YAHAV_SESSION_KEYS.portfolioIorId);
  return { id, iorId };
}
function yahavCallUrl(path5) {
  return literalUrl(`${YAHAV_NATIVE_ORIGIN}${path5}`);
}

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavShapeCall.ts
function yahavReadVars(ctx, path5, payload) {
  const session = yahavSessionOf(ctx);
  const held = session[YAHAV_SESSION_KEYS.security];
  const security = isRecord12(held) ? held : NATIVE_EMPTY_SECTOKEN;
  const csrf = sessionText(session, YAHAV_SESSION_KEYS.csrf);
  return yahavReadBody({ path: path5, now: /* @__PURE__ */ new Date(), state: { security, csrf }, payload });
}
function loginHeaders2(path5, ctx) {
  const session = yahavSessionOf(ctx);
  const mag = sessionText(session, YAHAV_SESSION_KEYS.mag);
  return YahavNativeHeaders_default({ path: path5, mag, session: "", xsrf: "" });
}
function readHeaders(path5, ctx) {
  const held = yahavSessionOf(ctx);
  const mag = sessionText(held, YAHAV_SESSION_KEYS.mag);
  const session = sessionText(held, YAHAV_SESSION_KEYS.session);
  const xsrf = sessionText(held, YAHAV_SESSION_KEYS.xsrf);
  return YahavNativeHeaders_default({ path: path5, mag, session, xsrf });
}
function yahavLoginHeaders(path5) {
  return loginHeaders2.bind(null, path5);
}
function yahavReadHeaders(path5) {
  return readHeaders.bind(null, path5);
}

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavShapeAccounts.ts
var YAHAV_ACCOUNT_URL = yahavCallUrl(YAHAV_BANCS_PATHS.account);
var YAHAV_ACCOUNT_HEADERS = yahavReadHeaders(YAHAV_BANCS_PATHS.account);
var DECIMAL = /^[+-]?\d+(?:\.\d+)?$/;
function accountsVars(ctx) {
  const portfolio = yahavPortfolioOf(ctx);
  const payload = yahavAccountsPayload(portfolio);
  return yahavReadVars(ctx, YAHAV_BANCS_PATHS.account, payload);
}
function balanceVars8(acct, ctx) {
  const portfolio = yahavPortfolioOf(ctx);
  const payload = yahavBalancePayload({ portfolio, account: acct });
  return yahavReadVars(ctx, YAHAV_BANCS_PATHS.account, payload);
}
function balanceRowsOf(body, acct) {
  const entities = yahavEntities(body);
  const entity = entities.find((candidate) => isYahavAccountOf(candidate.AccountId, acct));
  const rows = entity?.BalanceList;
  return Array.isArray(rows) ? rows.filter(isRecord12) : [];
}
function currentAmountOf(body, acct) {
  const rows = balanceRowsOf(body, acct);
  const current = rows.find(isCurrentBalType) ?? {};
  return getIn(current, ["CurrAmt", "Amt", "Value"]);
}
function isFiniteAmount(value) {
  const isText2 = typeof value === "string" && DECIMAL.test(value);
  if (!isText2 && typeof value !== "number") return false;
  const parsed = Number(value);
  return Number.isFinite(parsed);
}
function balanceAbsent(body, acct) {
  const amount = currentAmountOf(body, acct);
  return !isFiniteAmount(amount);
}
function balanceExtract9(body, acct) {
  const amount = currentAmountOf(body, acct);
  return Number(amount);
}
var YAHAV_CUSTOMER = {
  buildVars: accountsVars,
  extractAccounts: extractYahavAccounts,
  countDiscovered: countYahavAccounts,
  urlTag: YAHAV_ACCOUNT_URL,
  method: "POST",
  extraHeaders: YAHAV_ACCOUNT_HEADERS
};
var YAHAV_BALANCE = {
  buildVars: balanceVars8,
  extract: balanceExtract9,
  isAbsent: balanceAbsent,
  urlTag: YAHAV_ACCOUNT_URL,
  method: "POST",
  extraHeaders: YAHAV_ACCOUNT_HEADERS
};

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavShapeBootstrap.ts
function loginVars() {
  const now = /* @__PURE__ */ new Date();
  return yahavLoginBody(now);
}
function loginPatch() {
  return succeed({});
}
function profileVars(ctx) {
  const payload = yahavProfilePayload();
  return yahavReadVars(ctx, YAHAV_BANCS_PATHS.customer, payload);
}
function isCustomerUser(entity) {
  return entity.Ver === "CustomerUser_1.0.0";
}
function profilePatch(args) {
  const hasUser = yahavEntities(args.body).some(isCustomerUser);
  if (hasUser) return succeed({});
  return fail("GENERIC" /* Generic */, "profile customer missing");
}
function portfolioVars(ctx) {
  const payload = yahavPortfoliosPayload();
  return yahavReadVars(ctx, YAHAV_BANCS_PATHS.portfolio, payload);
}
function chosenPortfolio(entities) {
  const preferred = entities.find((entity) => entity.DefPortfolioInd === true);
  return preferred ?? entities.at(0) ?? {};
}
function portfolioPatch(args) {
  const entities = yahavEntities(args.body);
  const chosen = chosenPortfolio(entities);
  const id = getIn(chosen, ["Prtflio", "Id", "Id"]);
  const iorId = getIn(chosen, ["Prtflio", "Id", "iorId"]);
  const ref = yahavRefOf(id, iorId);
  if (ref === false) return fail("GENERIC" /* Generic */, "portfolio reference missing");
  return succeed({ [YAHAV_SESSION_KEYS.portfolioId]: ref.id, [YAHAV_SESSION_KEYS.portfolioIorId]: ref.iorId });
}
var LOGIN_STEP4 = {
  name: "login",
  urlTag: yahavCallUrl(YAHAV_BANCS_PATHS.login),
  method: "POST",
  buildVars: loginVars,
  extraHeaders: yahavLoginHeaders(YAHAV_BANCS_PATHS.login),
  extractPatch: loginPatch
};
var PROFILE_STEP = {
  name: "profile",
  urlTag: yahavCallUrl(YAHAV_BANCS_PATHS.customer),
  method: "POST",
  buildVars: profileVars,
  extraHeaders: yahavReadHeaders(YAHAV_BANCS_PATHS.customer),
  extractPatch: profilePatch
};
var PORTFOLIO_STEP = {
  name: "portfolio",
  urlTag: yahavCallUrl(YAHAV_BANCS_PATHS.portfolio),
  method: "POST",
  buildVars: portfolioVars,
  extraHeaders: yahavReadHeaders(YAHAV_BANCS_PATHS.portfolio),
  extractPatch: portfolioPatch
};
var YAHAV_BOOTSTRAP = [
  LOGIN_STEP4,
  PROFILE_STEP,
  PORTFOLIO_STEP
];
var YahavShapeBootstrap_default = YAHAV_BOOTSTRAP;

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavShapeSession.ts
var OK_CODES = /* @__PURE__ */ new Set([0, "0"]);
var PRINTABLE2 = /^[\x20-\x7E]{1,32768}$/;
var HEADER_RULES = [
  { key: YAHAV_SESSION_KEYS.session, header: "jesessionid", prefix: "JSESSIONID=" },
  { key: YAHAV_SESSION_KEYS.xsrf, header: "xsrf-token", prefix: "XSRF-TOKEN=" }
];
var TEXT_KEYS = [YAHAV_SESSION_KEYS.csrf, YAHAV_SESSION_KEYS.session, YAHAV_SESSION_KEYS.xsrf];
function refuse6(reason) {
  return fail("GENERIC" /* Generic */, reason);
}
function isAccepted(args) {
  if (args.status !== 200 || args.body.Ver !== YAHAV_ENVELOPE_VER) return false;
  const code = getIn(args.body, ["Status", "Code"]);
  const entities = getIn(args.body, ["Payload", "DataEntity"]);
  const isListed2 = entities === void 0 || Array.isArray(entities);
  return OK_CODES.has(code) && isRecord12(args.body.Payload) && isListed2;
}
function rotatedSecurity(body, previous) {
  const tokens = getIn(body, ["SecToken", "Token"]);
  const isIssued = Array.isArray(tokens) && tokens.length > 0;
  return isIssued ? body.SecToken : previous[YAHAV_SESSION_KEYS.security];
}
function rotatedCsrf(body, previous) {
  const raw = body.csrfTkn;
  if (raw === void 0 || raw === "") return succeed(previous[YAHAV_SESSION_KEYS.csrf]);
  const isText2 = typeof raw === "string" && PRINTABLE2.test(raw);
  return isText2 ? succeed(raw) : refuse6("session state invalid");
}
function headerIdPatch(rule, raw) {
  if (!PRINTABLE2.test(raw)) return refuse6("session state invalid");
  const bare = raw.replace(rule.prefix, "");
  return succeed({ [rule.key]: bare.split(";")[0] });
}
function rotatedId(rule, headers, previous) {
  const raw = headers[rule.header];
  if (raw === void 0 || raw === "") return succeed({ [rule.key]: previous[rule.key] });
  return headerIdPatch(rule, raw);
}
function foldId(ids, id) {
  if (!isOk(ids)) return ids;
  if (!isOk(id)) return id;
  return succeed({ ...ids.value, ...id.value });
}
function rotatedIds(args, previous) {
  const ids = HEADER_RULES.map((rule) => rotatedId(rule, args.headers, previous));
  const none2 = succeed({});
  return ids.reduce((current, id) => foldId(current, id), none2);
}
function completeState(state) {
  const hasToken = isRecord12(state[YAHAV_SESSION_KEYS.security]);
  const hasTexts = TEXT_KEYS.every((key) => sessionText(state, key) !== "");
  return hasToken && hasTexts ? succeed(state) : refuse6("session state missing");
}
function rotateYahavSession(args) {
  if (!isAccepted(args)) return refuse6("bank status");
  const previous = yahavSessionOf(args.ctx);
  const csrf = rotatedCsrf(args.body, previous);
  if (!isOk(csrf)) return csrf;
  const ids = rotatedIds(args, previous);
  if (!isOk(ids)) return ids;
  const security = rotatedSecurity(args.body, previous);
  return completeState({ ...ids.value, security, csrf: csrf.value });
}
var YAHAV_RESPONSE_SESSION = {
  headers: HEADER_RULES.map((rule) => rule.header),
  patch: rotateYahavSession
};
var YahavShapeSession_default = YAHAV_RESPONSE_SESSION;

// src/Scrapers/Pipeline/Banks/Yahav/bancs/BancsFields.ts
function pad22(n) {
  return String(n).padStart(2, "0");
}
function readDateIso(root, field) {
  const y = getIn(root, [field, "Year"]);
  const m = getIn(root, [field, "Month"]);
  const d = getIn(root, [field, "Day"]);
  if (!isNum(y) || !isNum(m) || !isNum(d)) return "";
  return `${String(y)}-${pad22(m)}-${pad22(d)}`;
}
function readString2(root, path5) {
  const v = getIn(root, path5);
  return isStr(v) ? v : "";
}
function readMagnitude(root) {
  return readString2(root, ["TotalCurAmt", "Amt", "Value"]);
}
function readCurrency(root) {
  return readString2(root, ["TotalCurAmt", "CurrCode", "CDE"]) || "ILS";
}
function firstNonEmpty(values) {
  return values.find((v) => v.length > 0) ?? "";
}
function readIdentifier(root) {
  return firstNonEmpty([
    readString2(root, ["TxnRef", "TrnRefSrcTrns", "TrnIdentLst", "0", "Id", "Id"]),
    readString2(root, ["TxnId", "TxnIds", "TRANSACTIONID"])
  ]);
}
function readDescription(root) {
  return firstNonEmpty([
    readString2(root, ["Memo"]),
    readString2(root, ["TxnType", "TypVal", "DSC"]),
    readString2(root, ["TxnType", "Desc"])
  ]);
}
function readTypeCode(root) {
  return firstNonEmpty([
    readString2(root, ["TxnType", "OthrSubTyp"]),
    readString2(root, ["TxnType", "TypVal", "CDE"])
  ]);
}
function readRunningBalance(root) {
  const v = readString2(root, ["StmtRunningBal", "0", "CurrAmt", "Amt", "Value"]);
  if (v === "") return Number.NaN;
  const n = Number(v);
  return Number.isFinite(n) ? n : Number.NaN;
}

// src/Scrapers/Pipeline/Banks/Yahav/bancs/BancsSign.ts
var LOG32 = getDebug(import.meta.url);
var BANCS_DEBIT_TYPES = /* @__PURE__ */ new Set(["outpymntord", "payment"]);
var BANCS_CREDIT_TYPES = /* @__PURE__ */ new Set(["inpymntord"]);
function parseMagnitude(root) {
  const raw = readMagnitude(root);
  const n = Number(raw);
  return Math.abs(n);
}
function toRow(root, index) {
  const magnitude = parseMagnitude(root);
  const runBal = readRunningBalance(root);
  const typeCode = readTypeCode(root).toLowerCase();
  const iso = readDateIso(root, "OrigDt");
  return { index, iso, magnitude, runBal, typeCode };
}
function byIsoAsc(a, b) {
  const byDate = a.iso.localeCompare(b.iso);
  if (byDate !== 0) return byDate;
  return a.index - b.index;
}
function deltaSign(cur, prev) {
  if (Number.isNaN(cur.runBal) || Number.isNaN(prev.runBal)) return 0;
  return Math.sign(cur.runBal - prev.runBal);
}
function typeSign(code) {
  if (BANCS_DEBIT_TYPES.has(code)) return -1;
  if (BANCS_CREDIT_TYPES.has(code)) return 1;
  return 0;
}
function finalizeSign(chosen) {
  if (chosen > 0) return 1;
  return -1;
}
function unresolvedMsg(k, typeCode) {
  const where = `row ${String(k)} type="${typeCode}"`;
  return `BaNCS sign unresolved (${where}) \u2014 default debit; verify on real-E2E`;
}
function disagreeMsg(k, delta, ts) {
  const nums = `row ${String(k)} delta=${String(delta)} type=${String(ts)}`;
  return `BaNCS sign disagreement (${nums}) \u2014 trusting balance delta`;
}
function warnFor(k, row, delta) {
  const ts = typeSign(row.typeCode);
  if (delta === 0 && ts === 0) return unresolvedMsg(k, row.typeCode);
  if (delta !== 0 && ts !== 0 && delta !== ts) return disagreeMsg(k, delta, ts);
  return "";
}
function resolveSign(sorted, k) {
  const cur = sorted[k];
  const delta = k > 0 ? deltaSign(cur, sorted[k - 1]) : 0;
  const message = warnFor(k, cur, delta);
  if (message !== "") LOG32.warn({ message });
  return finalizeSign(delta === 0 ? typeSign(cur.typeCode) : delta);
}
function signSorted(sorted) {
  const entries = sorted.map((row, k) => [row.index, resolveSign(sorted, k)]);
  return new Map(entries);
}
function computeSignedAmounts(items) {
  const rows = items.map((root, index) => toRow(root, index));
  const sorted = [...rows].sort(byIsoAsc);
  const signByIndex = signSorted(sorted);
  return rows.map((row) => (signByIndex.get(row.index) ?? -1) * row.magnitude);
}
var BancsSign_default = computeSignedAmounts;

// src/Scrapers/Pipeline/Banks/Yahav/bancs/BancsNormalizer.ts
function readProcessed(root) {
  return readDateIso(root, "PostedDt") || readDateIso(root, "OrigDt");
}
function bancsScalars(root, signedAmount2) {
  return {
    bancsDate: readDateIso(root, "OrigDt"),
    bancsProcessedDate: readProcessed(root),
    bancsAmount: signedAmount2,
    bancsCurrency: readCurrency(root),
    bancsDescription: readDescription(root),
    bancsIdentifier: readIdentifier(root)
  };
}
function flattenBancs(root, signedAmount2) {
  const scalars = bancsScalars(root, signedAmount2);
  return { ...root, ...scalars };
}
function signRows(bancsRows) {
  const signed = BancsSign_default(bancsRows);
  return new Map(bancsRows.map((row, j) => [row, signed[j]]));
}
function applySign(root, signByRow) {
  const signed = signByRow.get(root);
  if (signed === void 0) return root;
  return flattenBancs(root, signed);
}
function normalizeBancsRecords(items) {
  const bancsRows = items.filter(isBancsTxnRecord);
  if (bancsRows.length === 0) return items;
  const signByRow = signRows(bancsRows);
  return items.map((root) => applySign(root, signByRow));
}
var BancsNormalizer_default = normalizeBancsRecords;

// src/Scrapers/Pipeline/Mediator/Scrape/ScrapeReplay/MonthChunking.ts
var LOG33 = getDebug(import.meta.url);
function buildChunk(month, endTime) {
  const bounds = bankMonthBounds(month);
  const startDay = bankDayOfInstant(bounds.start);
  const boundEndTime = bounds.end.getTime();
  const cappedEndTime = Math.min(boundEndTime, endTime);
  const cappedEnd = new Date(cappedEndTime);
  const endDay = bankDayOfInstant(cappedEnd);
  if (startDay === false || endDay === false) return false;
  return stampChunk(startDay, endDay);
}
function stampChunk(startDay, endDay) {
  return {
    start: `${startDay}T00:00:00.000Z`,
    end: `${endDay}T23:59:59.000Z`
  };
}
function isMonthChunk(chunk) {
  return chunk !== false;
}
function buildChunkList(state, count) {
  const chunks = Array.from({ length: count }, (_, offset) => {
    const month = shiftBankMonth(state.month, offset);
    return buildChunk(month, state.endTime);
  });
  return chunks.every(isMonthChunk) ? chunks : false;
}
function resolveEndDate(end, futureMonths) {
  const endTime = end.getTime();
  if (!Number.isFinite(endTime)) return false;
  const today = /* @__PURE__ */ new Date();
  return endTime > today.getTime() ? today : end;
}
function buildInitialState(start, cappedEnd) {
  const month = bankMonthOfInstant(start);
  if (month === false) return false;
  return { month, endTime: cappedEnd.getTime() };
}
function chunkCount(state) {
  const last = bankMonthOfInstant(new Date(state.endTime));
  return last === false ? false : boundedMonthCount(state.month, last);
}
function buildBoundedChunks(state) {
  const count = chunkCount(state);
  if (count === false) {
    return rejectChunks(`range exceeds ${String(MAX_MONTH_REQUESTS)}-request budget`);
  }
  const chunks = buildChunkList(state, count);
  return chunks === false ? rejectChunks("invalid derived boundary") : chunks;
}
function rejectChunks(reason) {
  LOG33.warn({ message: `Month chunk generation skipped: ${reason}` });
  return false;
}
function generateMonthChunks(start, end, futureMonths) {
  const cappedEnd = resolveEndDate(end);
  if (cappedEnd === false) return rejectChunks("invalid end date");
  if (start.getTime() > cappedEnd.getTime()) return rejectChunks("start date follows end date");
  const state = buildInitialState(start, cappedEnd);
  if (state === false) return rejectChunks("invalid start date");
  return buildBoundedChunks(state);
}

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavShapeChunks.ts
var PLAN_ERROR = "Yahav: invalid or oversized month plan";
function fallbackChunk(end) {
  const day = bankDayOfInstant(end);
  if (day === false) throw new RangeError("Yahav: invalid scrape window end");
  const stamp = `${day}T00:00:00.000Z`;
  return { start: stamp, end: stamp };
}
function resolveScrapeChunks(ctx) {
  const start = new Date(ctx.options.startDate);
  const end = ScrapeWindowEnd_default(ctx);
  if (start.getTime() > end.getTime()) return [fallbackChunk(end)];
  return generateMonthChunks(start, end);
}
function scrapeChunks(ctx) {
  const chunks = resolveScrapeChunks(ctx);
  if (chunks !== false) return chunks;
  throw new RangeError(PLAN_ERROR);
}
function validatePlan2(ctx) {
  if (resolveScrapeChunks(ctx) !== false) return succeed(void 0);
  return fail("GENERIC" /* Generic */, PLAN_ERROR);
}
function chunkAt(chunks, cursor) {
  const idx = cursor === false ? 0 : cursor;
  const safe = Math.min(idx, chunks.length - 1);
  return chunks[safe];
}
function yahavDayOf(iso) {
  const [year, month, day] = iso.slice(0, 10).split("-");
  return { year: Number(year), month: Number(month), day: Number(day) };
}

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavShapeTxns.ts
function txnsVars11(acct, cursor, ctx) {
  const chunks = scrapeChunks(ctx);
  const chunk = chunkAt(chunks, cursor);
  const from = yahavDayOf(chunk.start);
  const to = yahavDayOf(chunk.end);
  const portfolio = yahavPortfolioOf(ctx);
  const payload = yahavTxnsPayload({ portfolio, account: acct, from, to });
  return yahavReadVars(ctx, YAHAV_BANCS_PATHS.account, payload);
}
function isAccountTxn(row, acct) {
  return row.Ver === "Transaction_1.0.0" && isYahavAccountOf(row.AccountId, acct);
}
function nextChunk(ctx, cursor) {
  const chunks = scrapeChunks(ctx);
  const next = (cursor === false ? 0 : cursor) + 1;
  return next < chunks.length ? next : false;
}
function txnsExtractPage12(args) {
  const entities = yahavEntities(args.body);
  const rows = entities.filter((row) => isAccountTxn(row, args.acct));
  const items = BancsNormalizer_default(rows);
  const nextCursor = nextChunk(args.ctx, args.cursor);
  return { items, nextCursor };
}
var YAHAV_TXNS = {
  buildVars: txnsVars11,
  extractPage: txnsExtractPage12,
  validatePlan: validatePlan2,
  windowNarrowing: "windowEnd",
  urlTag: YAHAV_ACCOUNT_URL,
  method: "POST",
  extraHeaders: YAHAV_ACCOUNT_HEADERS
};
var YahavShapeTxns_default = YAHAV_TXNS;

// src/Scrapers/Pipeline/Banks/Yahav/scrape/YahavShape.ts
function accountNumberOf12(acct) {
  return acct.id;
}
var YAHAV_SHAPE = {
  stepName: SCRAPE_LABEL2,
  accountNumberOf: accountNumberOf12,
  bootstrap: YahavShapeBootstrap_default,
  bodyDigest: YAHAV_BODY_DIGEST,
  responseSession: YahavShapeSession_default,
  customer: YAHAV_CUSTOMER,
  balance: YAHAV_BALANCE,
  transactions: YahavShapeTxns_default
};
var YahavShape_default = YAHAV_SHAPE;

// src/Scrapers/Pipeline/Banks/BankPipelineTableD.ts
var BANK_PIPELINE_TABLE_D = {
  ["payBox" /* PayBox */]: bankEntry(PAYBOX_API_DIRECT_CALL, PayBoxShape_default),
  ["pepper" /* Pepper */]: bankEntry(PipelineBankConfigPepper_default, PepperShape_default),
  ["visaCal" /* VisaCal */]: bankEntry(PipelineBankConfigVisaCal_default, VisaCalShape_default),
  ["yahav" /* Yahav */]: bankEntry(YAHAV_API_DIRECT_CALL, YahavShape_default)
};
var BankPipelineTableD_default = BANK_PIPELINE_TABLE_D;

// src/Scrapers/Pipeline/Banks/BankPipelineTable.ts
var BANK_PIPELINE_TABLE = {
  ...BankPipelineTableA_default,
  ...BankPipelineTableB_default,
  ...BankPipelineTableC_default,
  ...BankPipelineTableD_default
};
var BankPipelineTable_default = BANK_PIPELINE_TABLE;

// src/Scrapers/Pipeline/Banks/PipelineRegistry.ts
function registryOf(table) {
  const entries = Object.entries(table).map(([bank, entry]) => [bank, pipelineFactoryOf(entry)]);
  return Object.fromEntries(entries);
}
var PIPELINE_REGISTRY = registryOf(BankPipelineTable_default);
var PipelineRegistry_default = PIPELINE_REGISTRY;

// src/Scrapers/Pipeline/Core/BoundaryValidation.ts
var MAX_FUTURE_MONTHS = 24;
var MAX_CREDENTIAL_LENGTH = 256;
var MAX_DEVICE_SIGNATURE_LENGTH = 8192;
var MAX_TOKEN_LENGTH = 16384;
var LONG_FIELD_LIMITS = {
  deviceSignature: MAX_DEVICE_SIGNATURE_LENGTH,
  otpLongTermToken: MAX_TOKEN_LENGTH
};
function capFor(field) {
  if (Object.hasOwn(LONG_FIELD_LIMITS, field)) return LONG_FIELD_LIMITS[field];
  return MAX_CREDENTIAL_LENGTH;
}
function readStartTime(value) {
  try {
    return Date.prototype.getTime.call(value);
  } catch {
    return false;
  }
}
function validStartDate(options) {
  const time = readStartTime(options.startDate);
  if (time !== false && Number.isFinite(time)) return succeed(true);
  return fail("GENERIC" /* Generic */, "startDate must be a valid date");
}
function validFutureMonths(options) {
  const raw = options.futureMonthsToScrape;
  if (raw === void 0 || raw === null) return succeed(true);
  if (Number.isInteger(raw) && raw >= 0 && raw <= MAX_FUTURE_MONTHS) return succeed(true);
  return fail(
    "GENERIC" /* Generic */,
    `futureMonthsToScrape must be an integer between 0 and ${String(MAX_FUTURE_MONTHS)}`
  );
}
function persistentStateLengthFailure(state) {
  if (state.length <= MAX_ENCODED_CHARS) return false;
  return fail(
    "GENERIC" /* Generic */,
    `persistentAuthState exceeds ${String(MAX_ENCODED_CHARS)} characters`
  );
}
function validPersistentAuthState(options) {
  const state = options.persistentAuthState;
  if (state === void 0) return succeed(true);
  if (typeof state !== "string") {
    return fail("GENERIC" /* Generic */, "persistentAuthState must be a string");
  }
  const lengthFailure = persistentStateLengthFailure(state);
  return lengthFailure === false ? succeed(true) : lengthFailure;
}
function isCredentialBag(credentials) {
  return typeof credentials === "object" && credentials !== null;
}
function isOversizedEntry(entry) {
  const [field, value] = entry;
  if (typeof value !== "string") return false;
  const cap = capFor(field);
  return value.length > cap;
}
function validCredentialLengths(credentials) {
  const oversized = Object.entries(credentials).find(isOversizedEntry);
  if (oversized === void 0) return succeed(true);
  const [field] = oversized;
  const cap = capFor(field);
  return fail("GENERIC" /* Generic */, `${field} exceeds ${String(cap)} characters`);
}
function optionFailure(options) {
  const start = validStartDate(options);
  if (!start.success) return start;
  const future = validFutureMonths(options);
  if (!future.success) return future;
  const state = validPersistentAuthState(options);
  return state.success ? false : state;
}
function requiredFailure(credentials, policy) {
  if (!isCredentialBag(credentials)) {
    return fail("GENERIC" /* Generic */, "credentials must be an object");
  }
  const required = checkCredentialRules(credentials, policy?.requiredCreds);
  return required.success ? false : required;
}
function credentialFailure(credentials, policy) {
  const required = requiredFailure(credentials, policy);
  if (required !== false) return required;
  const lengths = validCredentialLengths(credentials);
  return lengths.success ? false : lengths;
}
function validateBoundary(options, credentials, policy) {
  const option = optionFailure(options);
  if (option !== false) return option;
  const credential = credentialFailure(credentials, policy);
  return credential === false ? succeed(true) : credential;
}
var BoundaryValidation_default = validateBoundary;

// src/Scrapers/Pipeline/Core/CredentialAliases.ts
var LEGACY_CREDENTIAL_ALIASES = {
  num: ["username"]
};
function aliasValue(bag, canonical2) {
  const aliases = LEGACY_CREDENTIAL_ALIASES[canonical2] ?? [];
  const hit = aliases.find((k) => bag[k] !== void 0);
  return hit === void 0 ? void 0 : bag[hit];
}
function fillCanonical(bag, canonical2) {
  if (bag[canonical2] !== void 0) return bag;
  const value = aliasValue(bag, canonical2);
  if (value === void 0) return bag;
  return { ...bag, [canonical2]: value };
}
function normalizeCredentials(credentials) {
  const bag = { ...credentials };
  const canonicals = Object.keys(LEGACY_CREDENTIAL_ALIASES);
  const filled = canonicals.reduce(
    (acc, canonical2) => fillCanonical(acc, canonical2),
    bag
  );
  return filled;
}
var CredentialAliases_default = normalizeCredentials;

// src/Scrapers/Pipeline/Strategy/Fetch/GraphQLFetchStrategy.ts
function mergeUnder(defaults, opts) {
  const extraHeaders = HeaderOverlay_default(defaults, opts.extraHeaders);
  return { ...opts, extraHeaders };
}
var EMPTY_OPTS = { extraHeaders: {} };
var GraphQLFetchStrategy = class extends NativeFetchStrategy {
  _defaultHeaders;
  /**
   * Bind the strategy to a GraphQL endpoint and an optional header floor.
   * @param baseUrl - GraphQL endpoint every operation is POSTed to.
   * @param defaultHeaders - Headers merged under each call's extraHeaders.
   * @param options - Bank-wide redirect, status, media type, decoding and
   *   per-request cap defaults; `capOnlyWithIntegrity` keeps the cap for
   *   operations that name an integrity policy, as the factory installs it.
   */
  constructor(baseUrl, defaultHeaders = {}, options = {}) {
    super(baseUrl, options);
    this._defaultHeaders = defaultHeaders;
  }
  /**
   * Execute a GraphQL operation by POSTing {query, variables} to the base URL.
   * @param query - GraphQL operation source (opaque string to this layer).
   * @param variables - Variables map passed verbatim under the 'variables' key.
   * @param opts - Optional fetch opts; extraHeaders propagate (e.g., Authorization).
   * @returns Procedure with the raw parsed response body (unwrap in ApiMediator).
   */
  query(query, variables, opts) {
    const body = { query, variables };
    const callOpts = opts ?? EMPTY_OPTS;
    const merged = mergeUnder(this._defaultHeaders, callOpts);
    return this.fetchPost(this._baseUrl, body, merged);
  }
};
var GraphQLFetchStrategy_default = GraphQLFetchStrategy;
function headersToRecord(headers) {
  if (headers === void 0) return {};
  if (headers instanceof Headers) {
    const entries = headers.entries();
    return Object.fromEntries(entries);
  }
  if (Array.isArray(headers)) return Object.fromEntries(headers);
  return { ...headers };
}
var FRAMING_HEADERS = /* @__PURE__ */ new Set(["content-length", "transfer-encoding"]);
function bodyBytes(init) {
  if (typeof init.body === "string") return Buffer.from(init.body, "utf8");
  if (init.body instanceof Uint8Array) return Buffer.from(init.body);
  return false;
}
function framedHeaders(init, bytes) {
  const headers = headersToRecord(init.headers);
  if (bytes === false) return headers;
  const kept = Object.entries(headers).filter(([name]) => {
    const lowered = name.toLowerCase();
    return !FRAMING_HEADERS.has(lowered);
  });
  return { ...Object.fromEntries(kept), "content-length": String(bytes.byteLength) };
}
function requestSignal2(timeoutMs) {
  const signals = [AbortSignal.timeout(timeoutMs)];
  const runSignal = currentAbortSignal();
  if (runSignal !== false) signals.push(runSignal);
  return AbortSignal.any(signals);
}
function buildOptions(request, bytes, signal) {
  const headers = framedHeaders(request.init, bytes);
  return { agent: request.agent, method: request.verb, headers, signal };
}
function endRequest(req, bytes) {
  if (bytes === false) {
    req.end();
    return false;
  }
  req.end(bytes);
  return true;
}
function sendRequest(request$1, signal) {
  const bytes = bodyBytes(request$1.init);
  const options = buildOptions(request$1, bytes, signal);
  return new Promise((resolve2, reject4) => {
    const req = request(request$1.url, options, resolve2);
    req.on("error", reject4);
    endRequest(req, bytes);
  });
}

// src/Scrapers/Pipeline/Strategy/Fetch/Mtls/MtlsResponse.ts
var RESPONSE_TOO_LARGE_REASON = "response too large";
var PrematureCloseError = class extends Error {
  code = "ECONNRESET";
};
var NO_BODY_STATUSES = /* @__PURE__ */ new Set([204, 205, 304]);
function refuseOversize(message, reject4) {
  reject4(new Error(RESPONSE_TOO_LARGE_REASON));
  message.destroy();
  return true;
}
function appendChunk(state, chunk) {
  state.size += chunk.byteLength;
  if (state.size > NETWORK_MAX_RESPONSE_BYTES) return refuseOversize(state.message, state.reject);
  state.chunks.push(chunk);
  return true;
}
function finishBody(state, resolve2) {
  const buffer = Buffer.concat(state.chunks);
  resolve2(buffer);
  return true;
}
function rejectPrematureClose(message, reject4) {
  if (message.readableEnded) return false;
  reject4(new PrematureCloseError("mtls response closed before end"));
  return true;
}
function collectBody(message) {
  return new Promise((resolve2, reject4) => {
    const state = { message, chunks: [], reject: reject4, size: 0 };
    message.on("data", (chunk) => appendChunk(state, chunk));
    message.on("end", () => finishBody(state, resolve2));
    message.on("error", reject4);
    message.on("close", () => rejectPrematureClose(message, reject4));
  });
}
function toHeaderValue(value) {
  if (Array.isArray(value)) return value.join(", ");
  return value;
}
function plainHeaderPairs(message) {
  const entries = Object.entries(message.headers);
  const nonCookie = entries.filter((entry) => entry[0] !== "set-cookie");
  return nonCookie.map((entry) => [entry[0], toHeaderValue(entry[1] ?? "")]);
}
function appendSetCookies(headers, cookies) {
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return headers;
}
function buildResponseHeaders(message) {
  const pairs = plainHeaderPairs(message);
  const headers = new Headers(pairs);
  const cookies = message.headers["set-cookie"] ?? [];
  return appendSetCookies(headers, cookies);
}
function toResponse(message, body) {
  const status = message.statusCode ?? 0;
  const headers = buildResponseHeaders(message);
  const responseBody = NO_BODY_STATUSES.has(status) ? null : new Uint8Array(body);
  return new Response(responseBody, { status, headers });
}

// src/Scrapers/Pipeline/Strategy/Fetch/Mtls/MtlsInvoke.ts
var DEFAULT_MTLS_REQUEST_TIMEOUT_MS = 3e4;
function toMtlsFailure(error, request) {
  const rawReason = toError(error).message;
  const reason = scrubUrlFromText(rawReason, request.url, request.redactUrlValues);
  const safeUrl2 = safeUrlForLog(request.url, request.redactUrlValues);
  const message = `${request.verb} ${safeUrl2} mtls error: ${reason}`;
  const errorType = TransportFailure_default(error);
  return fail(errorType, message);
}
function emptyResponse(message) {
  const empty = Buffer.alloc(0);
  return toResponse(message, empty);
}
async function readBody(message) {
  const body = await collectBody(message);
  return toResponse(message, body);
}
function isRateLimited(message) {
  return message.statusCode === 429;
}
function isHeaderRefusal(response, mediaType) {
  return isApiSuccess(response) && isMediaTypeMismatch(response, mediaType);
}
async function readMtlsResponse(message, mediaType) {
  const response = emptyResponse(message);
  if (!isRateLimited(message) && !isHeaderRefusal(response, mediaType)) return readBody(message);
  message.destroy();
  return response;
}
async function mtlsInvoke(request, timeoutMs) {
  const signal = requestSignal2(timeoutMs);
  try {
    const message = await sendRequest(request, signal);
    const response = await readMtlsResponse(message, request.mediaType);
    return succeed(response);
  } catch (error) {
    return mtlsFailure(error, request, signal);
  }
}
function mtlsFailure(error, request, signal) {
  if (!signal.aborted) return toMtlsFailure(error, request);
  const safeUrl2 = safeUrlForLog(request.url, request.redactUrlValues);
  return fail("TIMEOUT" /* Timeout */, `${request.verb} ${safeUrl2} mtls error: timeout`);
}
function toFallbackRequest(request, presented) {
  const { url, init, verb, mediaType, redactUrlValues } = request;
  return { url, init, verb, mediaType, redactUrlValues, presented };
}
function invokeFallback(request, presented, fallback) {
  const fallbackRequest = toFallbackRequest(request, presented);
  return fallback(fallbackRequest);
}
function invokeThrough(request, presented, options) {
  if (options.fallback !== void 0) return invokeFallback(request, presented, options.fallback);
  const timeoutMs = options.timeoutMs ?? DEFAULT_MTLS_REQUEST_TIMEOUT_MS;
  return mtlsInvoke(request, timeoutMs);
}
function targetFor(args) {
  const choice = args.source(args.url);
  const request = {
    ...args.policy,
    agent: choice.agent,
    url: args.url,
    init: args.init
  };
  return { request, presented: choice.presented };
}
function makeMtlsInvoke(source, options = {}) {
  const invoke = (url, init, policy) => {
    const target = targetFor({ source, url, init, policy });
    return invokeThrough(target.request, target.presented, options);
  };
  return invoke;
}
var MtlsInvoke_default = makeMtlsInvoke;

// src/Scrapers/Pipeline/Strategy/Fetch/Mtls/MtlsFetchStrategy.ts
var MtlsFetchStrategy = class extends NativeFetchStrategy {
  /**
   * Bind the strategy to a base URL and an mTLS agent source.
   * @param baseUrl - Base URL for API requests.
   * @param source - Picks the HTTPS agent (client cert + key) per request.
   * @param options - Per-execution fallback and timeout.
   */
  constructor(baseUrl, source, options = {}) {
    super(baseUrl);
    this._invoke = MtlsInvoke_default(source, options);
  }
};
var MtlsFetchStrategy_default = MtlsFetchStrategy;

// src/Scrapers/Pipeline/Strategy/Fetch/Mtls/MtlsGraphQLFetchStrategy.ts
var MtlsGraphQLFetchStrategy = class extends GraphQLFetchStrategy_default {
  /**
   * Bind the strategy to a base URL, an mTLS agent source, and defaults.
   * @param baseUrl - GraphQL endpoint URL.
   * @param source - Picks the HTTPS agent (client cert + key) per request.
   * @param settings - Default headers and per-execution mTLS settings.
   */
  constructor(baseUrl, source, settings = {}) {
    super(baseUrl, settings.headers ?? {});
    this._invoke = MtlsInvoke_default(source, settings.options);
  }
};
var MtlsGraphQLFetchStrategy_default = MtlsGraphQLFetchStrategy;

// src/Scrapers/Pipeline/Strategy/Fetch/OriginCookieJar.ts
var NO_ORIGIN = "";
function originOf(baseUrl, url) {
  const fullUrl = resolveFetchUrl(baseUrl, url);
  const parsed = URL.parse(fullUrl);
  if (parsed === null) return NO_ORIGIN;
  return parsed.origin;
}
function jarFor(jars, baseUrl, url) {
  const origin = originOf(baseUrl, url);
  if (origin === NO_ORIGIN) return createSimpleCookieJar();
  const known = jars.get(origin);
  if (known !== void 0) return known;
  const created = createSimpleCookieJar();
  jars.set(origin, created);
  return created;
}
function bindOriginAdd(jars, baseUrl) {
  return (url, lines) => jarFor(jars, baseUrl, url).add(lines);
}
function bindOriginHeader(jars, baseUrl) {
  return (url) => jarFor(jars, baseUrl, url).header();
}
function createOriginCookieJar(baseUrl) {
  const jars = /* @__PURE__ */ new Map();
  return { add: bindOriginAdd(jars, baseUrl), header: bindOriginHeader(jars, baseUrl) };
}

// src/Scrapers/Pipeline/Strategy/Fetch/SessionCookieHeaders.ts
function withSentinels(jar, url, headers) {
  const { cookieFor: cookieFor2 } = jar;
  if (cookieFor2 === void 0) return succeed(headers);
  const lookup = cookieFor2.bind(null, url);
  return substituteCookieHeadersBy(headers, { lookup, loose: decodeCookieLenient });
}
function withoutCookie(headers) {
  const kept = Object.entries(headers).filter(([name]) => name.toLowerCase() !== "cookie");
  return Object.fromEntries(kept);
}
function withCookieHeader(jar, url, headers) {
  const cookie = jar.header(url);
  if (cookie === "") return headers;
  return { ...withoutCookie(headers), cookie };
}
function sentinelHeaders(jar, headers) {
  if (jar.cookieFor === void 0) return {};
  return cookieSentinelHeaders(headers);
}
function jarHeaders(jar, url, headers) {
  const resolved = withSentinels(jar, url, headers);
  if (!isOk(resolved)) return resolved;
  const withCookie = withCookieHeader(jar, url, resolved.value);
  return succeed(withCookie);
}
function sessionHeaders(jar, sentinels, url) {
  const values = jarHeaders(jar, url, sentinels);
  if (!isOk(values)) return values;
  const names = Object.keys(sentinels).map((name) => name.toLowerCase());
  return succeed({ owned: ["cookie", ...names], values: values.value });
}

// src/Scrapers/Pipeline/Strategy/Fetch/SessionCookieFetchStrategy.ts
function answeringUrl(requestUrl, responseUrl) {
  if (responseUrl === void 0 || responseUrl === "") return requestUrl;
  return responseUrl;
}
function chainCookieSink(jar, url, hook) {
  return (lines, responseUrl) => {
    const origin = answeringUrl(url, responseUrl);
    const size = jar.add(origin, lines);
    if (hook) hook(lines, responseUrl);
    return size;
  };
}
function headerOption(jar, url) {
  const header = jar.header(url);
  if (header === "") return none();
  return some(header);
}
function withJar2(jar, url, opts) {
  const headers = jarHeaders(jar, url, opts.extraHeaders);
  if (!isOk(headers)) return headers;
  const onSetCookie = chainCookieSink(jar, url, opts.onSetCookie);
  const sentinels = sentinelHeaders(jar, opts.extraHeaders);
  const sessionHeadersFor = sessionHeaders.bind(null, jar, sentinels);
  return succeed({ ...opts, extraHeaders: headers.value, onSetCookie, sessionHeadersFor });
}
var SessionCookieFetchStrategy = class {
  _inner;
  _jar;
  /**
   * Wrap a transport.
   * @param inner - The transport that sends the requests.
   * @param baseUrl - The transport's base URL, which relative URLs join.
   * @param jar - The jar to keep; default a fresh origin-scoped jar.
   */
  constructor(inner, baseUrl, jar) {
    this._inner = inner;
    this._jar = jar ?? createOriginCookieJar(baseUrl);
  }
  /**
   * POST through the inner transport with the origin's session cookies.
   * @param url - Target URL.
   * @param data - POST body.
   * @param opts - Caller fetch options.
   * @returns The inner transport's Procedure, or the header failure.
   */
  async fetchPost(url, data, opts) {
    const jarOpts = withJar2(this._jar, url, opts);
    if (!isOk(jarOpts)) return jarOpts;
    return this._inner.fetchPost(url, data, jarOpts.value);
  }
  /**
   * GET through the inner transport with the origin's session cookies.
   * @param url - Target URL.
   * @param opts - Caller fetch options.
   * @returns The inner transport's Procedure, or the header failure.
   */
  async fetchGet(url, opts) {
    const jarOpts = withJar2(this._jar, url, opts);
    if (!isOk(jarOpts)) return jarOpts;
    return this._inner.fetchGet(url, jarOpts.value);
  }
};
function withSessionCookies(transport, args) {
  if (args.sessionCookies !== true) return transport;
  return Reflect.construct(SessionCookieFetchStrategy, [transport, args.identityBaseUrl]);
}
function toCookieSession(jar) {
  const { cookieFor: cookieFor2, set, exportAll: exportAll2, importAll: importAll2, clear } = jar;
  const headerFor2 = headerOption.bind(null, jar);
  return { cookieFor: cookieFor2, headerFor: headerFor2, set, exportAll: exportAll2, importAll: importAll2, clear };
}
function withCookieSession(transport, args) {
  const domains = args.cookieDomains;
  if (args.sessionCookies !== true || domains === void 0) {
    return { transport: withSessionCookies(transport, args) };
  }
  const jar = createDomainCookieJar(args.identityBaseUrl, domains);
  const ctorArgs = [transport, args.identityBaseUrl, jar];
  const decorated = Reflect.construct(SessionCookieFetchStrategy, ctorArgs);
  return { transport: decorated, cookies: toCookieSession(jar) };
}

// src/Scrapers/Pipeline/Mediator/Api/ITokenResolver.ts
var NULL_RESOLVER_MESSAGE = "no token resolver registered";
async function nullResolverResolve() {
  await Promise.resolve();
  return fail("GENERIC" /* Generic */, NULL_RESOLVER_MESSAGE);
}
async function nullResolverRefresh() {
  await Promise.resolve();
  return fail("GENERIC" /* Generic */, NULL_RESOLVER_MESSAGE);
}
var NULL_RESOLVER = {
  name: "NullResolver",
  resolve: nullResolverResolve,
  refresh: nullResolverRefresh
};

// src/Scrapers/Pipeline/Mediator/Api/TokenResolverBuilder.ts
async function runFresh(deps) {
  return deps.strategy.primeFresh(deps.bus, deps.ctx, deps.creds);
}
function canEscalate(first, deps) {
  if (isRunAborted() || isTerminalFailure(first)) return false;
  if (!deps.strategy.hasWarmState(deps.creds)) return false;
  return deps.strategy.mayEscalateWarmFailure?.(first) ?? true;
}
async function runInitial(deps) {
  const first = await deps.strategy.primeInitial(deps.bus, deps.ctx, deps.creds);
  if (isOk(first)) return first;
  if (!canEscalate(first, deps)) return first;
  return runFresh(deps);
}
function bindResolverPair(deps) {
  const resolve2 = () => runInitial(deps);
  const refresh = () => runFresh(deps);
  return { resolve: resolve2, refresh };
}
function bindRecover(deps) {
  const { strategy } = deps;
  if (!strategy.primeRecover) return {};
  const primeRecover = strategy.primeRecover.bind(strategy);
  const recover = () => primeRecover(deps.bus, deps.ctx, deps.creds);
  return { recover };
}
function buildResolverFromStrategy(args) {
  const deps = {
    strategy: args.strategy,
    bus: args.bus,
    ctx: args.ctx,
    creds: args.creds
  };
  return { name: args.strategy.name, ...bindResolverPair(deps), ...bindRecover(deps) };
}
var TokenResolverBuilder_default = buildResolverFromStrategy;

// src/Scrapers/Pipeline/Mediator/Api/ApiMediator.state.ts
var HEADER_SESSION_POLICY = {
  installHeader: true,
  rearmOnReject: true,
  wholeScrapeRecovery: false
};
function makeInitialMediatorState() {
  return {
    rawAuth: "",
    resolver: NULL_RESOLVER,
    sessionContext: Object.freeze({}),
    sessionWarm: false,
    isRefreshing: false,
    ...HEADER_SESSION_POLICY
  };
}
function setRawAuthOp(state, headerValue) {
  state.rawAuth = headerValue;
  return true;
}
function setSessionContextOp(state, ctx) {
  state.sessionContext = Object.freeze({ ...ctx });
  return true;
}
function getSessionContextOp(state) {
  return state.sessionContext;
}
function setSessionWarmOp(state, value) {
  state.sessionWarm = value;
  return value;
}
function setAuthPolicyOp(state, policy) {
  state.rearmOnReject = policy.rearmOnReject;
  state.installHeader = policy.installHeader;
  state.wholeScrapeRecovery = policy.wholeScrapeRecovery ?? false;
  return true;
}
function getWholeScrapeRecoveryOp(state) {
  return state.wholeScrapeRecovery;
}
function getSessionWarmOp(state) {
  return state.sessionWarm;
}
function setRecoveryHookOp(state, hook) {
  state.onRecovered = hook;
  return true;
}
function setBearerOp(state, token) {
  return setRawAuthOp(state, `Bearer ${token}`);
}
function withTokenResolverOp(state, resolver) {
  state.resolver = resolver;
  return true;
}
function withTokenStrategyOp(args) {
  const { state, self, strategy, ctx, creds } = args;
  state.resolver = TokenResolverBuilder_default({ strategy, bus: self, ctx, creds });
  return true;
}
async function primeSessionOp(state) {
  return state.resolver.resolve();
}

// src/Scrapers/Pipeline/Mediator/Api/ApiMediator.retry.ts
function refreshMint(resolver) {
  return resolver.refresh();
}
function recoverMint(resolver) {
  if (resolver.recover) return resolver.recover();
  return resolver.refresh();
}
async function safeMintOp(state, mint) {
  try {
    return await mint(state.resolver);
  } catch (error) {
    const message = toErrorMessage(error);
    return fail("GENERIC" /* Generic */, `token resolver threw: ${message}`);
  }
}
function refreshBusyFailure() {
  return fail("GENERIC" /* Generic */, "refresh already in progress (re-entrancy guard)");
}
async function guardedMintOp(state, mint) {
  if (state.isRefreshing) return refreshBusyFailure();
  state.isRefreshing = true;
  try {
    return await safeMintOp(state, mint);
  } finally {
    state.isRefreshing = false;
  }
}
async function guardedRefreshOp(state) {
  return guardedMintOp(state, refreshMint);
}
function applyRefreshedAuth(state, refreshed) {
  if (!isOk(refreshed)) return false;
  if (!state.installHeader) return true;
  if (refreshed.value.length === 0) return false;
  setRawAuthOp(state, refreshed.value);
  return true;
}
function isUnauthorizedFailure(first) {
  if (first.success) return false;
  return ApiMediator_authReject_default(first);
}
async function runRecoveredHook(state, refreshed, wasWarm) {
  if (!isOk(refreshed)) return false;
  if (state.onRecovered === void 0) return false;
  await state.onRecovered(refreshed.value, wasWarm);
  return true;
}
async function rearmAfterAuthRejection(state) {
  const wasWarm = getSessionWarmOp(state);
  const refreshed = await guardedRefreshOp(state);
  const isRearmed = applyRefreshedAuth(state, refreshed);
  if (!isRearmed) return { isRearmed, refreshed };
  setSessionWarmOp(state, false);
  await runRecoveredHook(state, refreshed, wasWarm);
  return { isRearmed, refreshed };
}
async function retryOn401Op(args) {
  const first = await args.fire();
  if (!isUnauthorizedFailure(first)) return first;
  if (!args.state.rearmOnReject) return first;
  const rearm = await rearmAfterAuthRejection(args.state);
  if (rearm.isRearmed) return args.fire();
  return preferTerminalFailure(rearm.refreshed, first);
}
function discardOnFailedRecovery(state, refreshed) {
  setRawAuthOp(state, "");
  return refreshed;
}
async function mintWithoutStaleAuth(state) {
  if (state.isRefreshing) return refreshBusyFailure();
  setRawAuthOp(state, "");
  return guardedMintOp(state, recoverMint);
}
async function recoverSessionOp(state) {
  const wasWarm = getSessionWarmOp(state);
  const refreshed = await mintWithoutStaleAuth(state);
  const isReady = applyRefreshedAuth(state, refreshed);
  setSessionWarmOp(state, false);
  if (!isReady) return discardOnFailedRecovery(state, refreshed);
  await runRecoveredHook(state, refreshed, wasWarm);
  return refreshed;
}

// src/Scrapers/Pipeline/Mediator/Api/ApiMediator.transport.ts
var NO_EXTRA_HEADERS = Object.freeze({});
function recordEmptyStatus(outcome) {
  return () => {
    outcome.hasEmptyStatus = true;
    return 1;
  };
}
function splitFragment(url) {
  const hashAt = url.indexOf("#");
  if (hashAt < 0) return [url, ""];
  return [url.slice(0, hashAt), url.slice(hashAt)];
}
function appendQuery(url, query) {
  const keys = Object.keys(query);
  if (keys.length === 0) return url;
  const parts = keys.map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`);
  const joined2 = parts.join("&");
  const [base, fragment] = splitFragment(url);
  if (base.includes("?")) return `${base}&${joined2}${fragment}`;
  return `${base}?${joined2}${fragment}`;
}
function buildHeaders(rawAuth) {
  if (rawAuth === "") return {};
  return { authorization: rawAuth };
}
function mergeHeaders(rawAuth, extra) {
  const stored = buildHeaders(rawAuth);
  return HeaderOverlay_default(extra, stored);
}
function firstErrorMessage(errors) {
  if (errors.length === 0) return "";
  const message = errors[0].message;
  if (typeof message === "string" && message.length > 0) return message;
  return "<unknown>";
}
var OPERATION_NAME_RE = /\b(?:query|mutation|subscription)\s+([A-Za-z_]\w*)/u;
var NON_CODE_RE = /#[^\n]*|"""[\s\S]*?"""|"(?:[^"\\\n]|\\.)*"/gu;
function stripNonCode(queryString) {
  return queryString.replaceAll(NON_CODE_RE, " ");
}
function operationName(queryString) {
  const executable = stripNonCode(queryString);
  const match = OPERATION_NAME_RE.exec(executable);
  if (match === null) return "";
  return match[1];
}
function operationLabel(operation) {
  if (operation.length === 0) return "";
  return ` [${operation}]`;
}
function envelopeErrorFail(label, operation) {
  const at = operationLabel(operation);
  const failure = fail("GENERIC" /* Generic */, `graphql errors${at}: ${label}`);
  return { ...failure, messageOnlyFailure: true };
}
function envelopeMissingDataFail(operation) {
  const at = operationLabel(operation);
  return fail("GENERIC" /* Generic */, `graphql response${at} missing data`);
}
function unwrapGraphql(envelope, operation) {
  const errors = envelope.errors ?? [];
  const errorLabel = firstErrorMessage(errors);
  if (errorLabel.length > 0) return envelopeErrorFail(errorLabel, operation);
  if (envelope.data === void 0) return envelopeMissingDataFail(operation);
  return succeed(envelope.data);
}
async function firePost2(args) {
  const headers = mergeHeaders(args.rawAuth, args.extraHeaders);
  const finalUrl = appendQuery(args.url, args.query);
  const { policy, onSetCookie, redactUrlValues } = args;
  const fetchOpts = { ...policy, extraHeaders: headers, onSetCookie, redactUrlValues };
  return args.deps.fetchStrategy.fetchPost(finalUrl, args.body, fetchOpts);
}
async function fireGet2(args) {
  const extraHeaders = mergeHeaders(args.rawAuth, args.extraHeaders);
  const finalUrl = appendQuery(args.url, args.query);
  const { policy, onSetCookie, redactUrlValues } = args;
  const fetchOpts = { ...policy, extraHeaders, onSetCookie, redactUrlValues };
  return args.deps.fetchStrategy.fetchGet(finalUrl, fetchOpts);
}
async function sendQuery(args, onEmptyResponse) {
  const extraHeaders = mergeHeaders(args.rawAuth, args.extraHeaders);
  const opts = { ...args.policy, extraHeaders, onEmptyResponse };
  const { queryString, variables } = args;
  return args.deps.graphqlStrategy.query(queryString, variables, opts);
}
async function fireQuery(args) {
  const outcome = { hasEmptyStatus: false };
  const onEmptyResponse = recordEmptyStatus(outcome);
  const envelopeProc = await sendQuery(args, onEmptyResponse);
  if (!isOk(envelopeProc)) return envelopeProc;
  if (outcome.hasEmptyStatus) return emptyAnswer();
  const operation = operationName(args.queryString);
  return unwrapGraphql(envelopeProc.value, operation);
}

// src/Scrapers/Pipeline/Mediator/Api/ApiMediator.ops.ts
function buildFirePostExtras(args) {
  return {
    extraHeaders: args.opts?.extraHeaders ?? NO_EXTRA_HEADERS,
    query: args.opts?.query ?? NO_EXTRA_HEADERS,
    onSetCookie: args.opts?.onSetCookie,
    policy: args.opts?.policy,
    redactUrlValues: args.opts?.redactUrlValues
  };
}
function withHmacExtras(args, url, extras) {
  const hmac = buildHmacHeaders({
    session: args.ctx.state.sessionContext,
    method: "POST",
    url,
    body: args.body,
    bodyEncoding: extras.policy?.bodyEncoding
  });
  return { ...extras, extraHeaders: HeaderOverlay_default(extras.extraHeaders, hmac) };
}
function buildFirePostArgs(args, urlValue) {
  const baseExtras = buildFirePostExtras(args);
  const extras = withHmacExtras(args, urlValue, baseExtras);
  const { ctx, body } = args;
  return { deps: ctx.deps, url: urlValue, body, rawAuth: ctx.state.rawAuth, ...extras };
}
function makeApiPostFireOnce(args, urlValue) {
  return async () => {
    const firePostArgs = buildFirePostArgs(args, urlValue);
    return firePost2(firePostArgs);
  };
}
async function apiPostOp(args) {
  const urlProc = resolveWkUrl(args.wkUrl, args.ctx.bankHint);
  if (!isOk(urlProc)) return urlProc;
  const fire = makeApiPostFireOnce(args, urlProc.value);
  return retryOn401Op({ state: args.ctx.state, fire });
}
function buildGetHeaders(ctx, url, opts) {
  const hmac = buildHmacHeaders({ session: ctx.state.sessionContext, method: "GET", url });
  const callerHeaders = opts?.extraHeaders ?? NO_EXTRA_HEADERS;
  return HeaderOverlay_default(callerHeaders, hmac);
}
function buildFireGetExtras(ctx, url, opts) {
  const extraHeaders = buildGetHeaders(ctx, url, opts);
  const query = opts?.query ?? NO_EXTRA_HEADERS;
  const { redactUrlValues, onSetCookie, policy } = { ...opts };
  return { extraHeaders, query, onSetCookie, policy, redactUrlValues };
}
function makeApiGetFireOnce(ctx, urlValue, opts) {
  return async () => {
    const extras = buildFireGetExtras(ctx, urlValue, opts);
    return fireGet2({ deps: ctx.deps, url: urlValue, rawAuth: ctx.state.rawAuth, ...extras });
  };
}
async function apiGetOp(ctx, wkUrl, opts) {
  const urlProc = resolveWkUrl(wkUrl, ctx.bankHint);
  if (!isOk(urlProc)) return urlProc;
  const fire = makeApiGetFireOnce(ctx, urlProc.value, opts);
  return retryOn401Op({ state: ctx.state, fire });
}
function buildFireQueryArgs(args, queryString) {
  const { ctx, variables, opts } = args;
  const base = { deps: ctx.deps, queryString, variables, rawAuth: ctx.state.rawAuth };
  return {
    ...base,
    extraHeaders: opts?.extraHeaders ?? NO_EXTRA_HEADERS,
    policy: opts?.policy
  };
}
function makeApiQueryFireOnce(args, queryString) {
  return async () => {
    const fireQueryArgs = buildFireQueryArgs(args, queryString);
    return fireQuery(fireQueryArgs);
  };
}
async function apiQueryOp(args) {
  const queryProc = resolveWkQuery(args.wkQuery, args.ctx.bankHint);
  if (!isOk(queryProc)) return queryProc;
  const fire = makeApiQueryFireOnce(args, queryProc.value);
  return retryOn401Op({ state: args.ctx.state, fire });
}

// src/Scrapers/Pipeline/Mediator/Api/ApiMediator.recovery.ts
function bindSetSessionWarm(state) {
  return (value) => setSessionWarmOp(state, value);
}
function bindWasSessionWarm(state) {
  return () => getSessionWarmOp(state);
}
function bindRecoversWholeScrape(state) {
  return () => getWholeScrapeRecoveryOp(state);
}
function bindRecoverSession(state) {
  return async () => recoverSessionOp(state);
}
function bindWithRecoveryHook(state) {
  return (hook) => setRecoveryHookOp(state, hook);
}
function bindSetAuthPolicy(state) {
  return (policy) => setAuthPolicyOp(state, policy);
}
function buildRecoveryMethods(state) {
  return {
    setSessionWarm: bindSetSessionWarm(state),
    wasSessionWarm: bindWasSessionWarm(state),
    recoversWholeScrape: bindRecoversWholeScrape(state),
    recoverSession: bindRecoverSession(state),
    withRecoveryHook: bindWithRecoveryHook(state),
    setAuthPolicy: bindSetAuthPolicy(state)
  };
}
var ApiMediator_recovery_default = buildRecoveryMethods;

// src/Scrapers/Pipeline/Mediator/Api/ApiMediator.builders.ts
function bindSetRawAuth(state) {
  return (h) => setRawAuthOp(state, h);
}
function bindSetBearer(state) {
  return (t) => setBearerOp(state, t);
}
function bindSetSessionContext(state) {
  return (ctx) => setSessionContextOp(state, ctx);
}
function bindGetSessionContext(state) {
  return () => getSessionContextOp(state);
}
function buildAuthMethods(state) {
  return {
    setRawAuth: bindSetRawAuth(state),
    setBearer: bindSetBearer(state),
    setSessionContext: bindSetSessionContext(state),
    getSessionContext: bindGetSessionContext(state)
  };
}
function bindWithTokenResolver(state) {
  return (r) => withTokenResolverOp(state, r);
}
function bindWithTokenStrategy(state, self) {
  return (strategy, ctx, creds) => withTokenStrategyOp({ state, self, strategy, ctx, creds });
}
function bindPrimeSession(state) {
  return async () => primeSessionOp(state);
}
function buildResolverMethods(self, state) {
  return {
    withTokenResolver: bindWithTokenResolver(state),
    withTokenStrategy: bindWithTokenStrategy(state, self),
    primeSession: bindPrimeSession(state)
  };
}
function bindApiPost(ctx) {
  return async (wkUrl, body, opts) => apiPostOp({ ctx, wkUrl, body, opts });
}
function bindApiGet(ctx) {
  return async (wkUrl, opts) => apiGetOp(ctx, wkUrl, opts);
}
function bindApiQuery(ctx) {
  return async (wkQuery, variables, opts) => apiQueryOp({ ctx, wkQuery, variables, opts });
}
function buildCallMethods(ctx) {
  return {
    apiPost: bindApiPost(ctx),
    apiGet: bindApiGet(ctx),
    apiQuery: bindApiQuery(ctx)
  };
}
function assembleMediator(self, ctx) {
  const auth = buildAuthMethods(ctx.state);
  const resolver = buildResolverMethods(self, ctx.state);
  const calls = buildCallMethods(ctx);
  const recovery = ApiMediator_recovery_default(ctx.state);
  const base = Object.assign(self, auth, resolver, calls);
  return Object.assign(base, recovery);
}
var ApiMediator_builders_default = assembleMediator;

// src/Scrapers/Pipeline/Mediator/Api/ApiMediator.factory.ts
function buildCallContext(deps) {
  const state = makeInitialMediatorState();
  return { state, deps, bankHint: deps.bankHint };
}
function createApiMediator(bankHint, fetchStrategy, graphqlStrategy) {
  const deps = { bankHint, fetchStrategy, graphqlStrategy };
  const ctx = buildCallContext(deps);
  const self = {};
  return ApiMediator_builders_default(self, ctx);
}
var ApiMediator_factory_default = createApiMediator;
function fixedAgentSource(agent, presented) {
  const choice = { agent, presented };
  const source = () => choice;
  return source;
}
function digestOf(certPem) {
  const { raw } = new X509Certificate(certPem);
  const sha256 = createHash("sha256").update(raw).digest("hex");
  return { sha256 };
}
function presentedOf(cert) {
  if (cert === false) return false;
  try {
    return digestOf(cert.cert);
  } catch {
    return false;
  }
}

// src/Scrapers/Pipeline/Strategy/Fetch/Mtls/ClientCertHolder.ts
var INVALID_CERT = "client certificate invalid";
function pickAgent(state, url) {
  const installed = state.installed.get("cert");
  if (installed === void 0) return state.plain;
  if (URL.parse(url)?.origin !== state.origin) return state.plain;
  return installed;
}
function isMatchingPair(pair) {
  try {
    const key = createPrivateKey(pair.key);
    const cert = new X509Certificate(pair.cert);
    return cert.checkPrivateKey(key);
  } catch {
    return false;
  }
}
function installPair(state, pair) {
  if (!isMatchingPair(pair)) return fail("GENERIC" /* Generic */, INVALID_CERT);
  const agent = state.buildAgent(pair);
  const presented = presentedOf(pair);
  const previous = state.installed.get("cert");
  state.installed.set("cert", { agent, presented });
  previous?.agent.destroy();
  return succeed(true);
}
function clearPair(state) {
  const previous = state.installed.get("cert");
  state.installed.delete("cert");
  previous?.agent.destroy();
  return true;
}
function createClientCertHolder(origin, buildAgent) {
  const plain = { agent: buildAgent(false), presented: false };
  const state = { origin, plain, buildAgent, installed: /* @__PURE__ */ new Map() };
  const source = pickAgent.bind(null, state);
  const install = installPair.bind(null, state);
  const clear = clearPair.bind(null, state);
  return { source, control: { install, clear } };
}

// src/Scrapers/Pipeline/Strategy/Fetch/Tls/DerSignatureAlgorithm.ts
var SEQUENCE = 48;
var OBJECT_IDENTIFIER = 6;
var CONTEXT_0 = 160;
var LONG_FORM = 128;
var MAX_LENGTH_BYTES = 4;
var OID_RADIX = 128;
var MAX_SUBIDENTIFIER = Number.MAX_SAFE_INTEGER;
var SECOND_ARC_SPAN = 40;
var MAX_ROOT_ARC = 2;
var NO_NODE = { start: -1, end: -1 };
var OID_SEED = { values: [], pending: 0, isWellFormed: true };
function readLength(raw, offset) {
  const first = raw.readUInt8(offset);
  if (first < LONG_FORM) return [first, offset + 1];
  const count = first - LONG_FORM;
  const isUnsupported = count === 0 || count > MAX_LENGTH_BYTES;
  if (isUnsupported || offset + 1 + count > raw.length) return [-1, offset];
  const length = raw.readUIntBE(offset + 1, count);
  return [length, offset + 1 + count];
}
function readNode(cursor, tag) {
  const { raw, offset, limit } = cursor;
  if (offset < 0 || offset + 2 > limit || raw.readUInt8(offset) !== tag) return NO_NODE;
  const [length, start] = readLength(raw, offset + 1);
  const end = start + length;
  if (length < 0 || end > limit) return NO_NODE;
  return { start, end };
}
function contentOf(raw, node) {
  return { raw, offset: node.start, limit: node.end };
}
function appendOidByte(acc, byte) {
  const isPadding = acc.pending === 0 && byte === OID_RADIX;
  const pending = acc.pending * OID_RADIX + byte % OID_RADIX;
  const isWellFormed = acc.isWellFormed && !isPadding && pending <= MAX_SUBIDENTIFIER;
  if (byte >= OID_RADIX) return { values: acc.values, pending, isWellFormed };
  return { values: [...acc.values, pending], pending: 0, isWellFormed };
}
function splitRootArc(values) {
  const [combined = 0, ...rest] = values;
  const quotient = Math.floor(combined / SECOND_ARC_SPAN);
  const root = Math.min(quotient, MAX_ROOT_ARC);
  return [root, combined - root * SECOND_ARC_SPAN, ...rest];
}
function foldOid(raw, node) {
  const content = raw.subarray(node.start, node.end);
  return [...content].reduce(
    (acc, byte) => appendOidByte(acc, byte),
    OID_SEED
  );
}
function decodeOid(raw, node) {
  if (node.end <= node.start) return "";
  const decoded = foldOid(raw, node);
  if (!decoded.isWellFormed || decoded.pending !== 0) return "";
  return splitRootArc(decoded.values).join(".");
}
function childOf(cursor, tag) {
  const node = readNode(cursor, tag);
  return contentOf(cursor.raw, node);
}
function readPssHash(params) {
  const pssFields = childOf(params, SEQUENCE);
  const explicitBody = childOf(pssFields, CONTEXT_0);
  const hashFields = childOf(explicitBody, SEQUENCE);
  const hashOid = readNode(hashFields, OBJECT_IDENTIFIER);
  return decodeOid(params.raw, hashOid);
}
function nodeAt(raw, start, limit) {
  return readNode({ raw, offset: start, limit }, SEQUENCE);
}
function readSignatureAlgorithm(raw) {
  const certificate = nodeAt(raw, 0, raw.length);
  const certificateFields = contentOf(raw, certificate);
  const tbs = readNode(certificateFields, SEQUENCE);
  const algorithm = nodeAt(raw, tbs.end, certificate.end);
  const algorithmFields = contentOf(raw, algorithm);
  const oid = readNode(algorithmFields, OBJECT_IDENTIFIER);
  const pssHashOid = readPssHash({ raw, offset: oid.end, limit: algorithm.end });
  return { oid: decodeOid(raw, oid), pssHashOid };
}

// src/Scrapers/Pipeline/Strategy/Fetch/Tls/ServerCertificateFloor.ts
var SERVER_CERT_FLOOR_REASON = "server certificate chain is below the TLS security floor (weak key or signature)";
var MIN_MODULUS_BITS2 = 2048;
var MIN_DSA_DIVISOR_BITS = 224;
var STRONG_CURVES = /* @__PURE__ */ new Set([
  "secp224r1",
  "prime256v1",
  "secp384r1",
  "secp521r1"
]);
var EDDSA_ARC = "1.3.101";
var STRONG_SIGNATURE_OIDS = /* @__PURE__ */ new Set([
  "1.2.840.113549.1.1.11",
  // sha256WithRSAEncryption
  "1.2.840.113549.1.1.12",
  // sha384WithRSAEncryption
  "1.2.840.113549.1.1.13",
  // sha512WithRSAEncryption
  "1.2.840.113549.1.1.14",
  // sha224WithRSAEncryption
  "1.2.840.10045.4.3.1",
  // ecdsa-with-SHA224
  "1.2.840.10045.4.3.2",
  // ecdsa-with-SHA256
  "1.2.840.10045.4.3.3",
  // ecdsa-with-SHA384
  "1.2.840.10045.4.3.4",
  // ecdsa-with-SHA512
  `${EDDSA_ARC}.112`,
  // Ed25519
  `${EDDSA_ARC}.113`
  // Ed448
]);
var RSASSA_PSS_OID = "1.2.840.113549.1.1.10";
var STRONG_PSS_HASH_OIDS = /* @__PURE__ */ new Set([
  "2.16.840.1.101.3.4.2.1",
  // sha256
  "2.16.840.1.101.3.4.2.2",
  // sha384
  "2.16.840.1.101.3.4.2.3",
  // sha512
  "2.16.840.1.101.3.4.2.4"
  // sha224
]);
function hasStrongModulus(key) {
  const bits = key.asymmetricKeyDetails?.modulusLength ?? 0;
  return bits >= MIN_MODULUS_BITS2;
}
function hasStrongDsaGroup(key) {
  const divisorBits = key.asymmetricKeyDetails?.divisorLength ?? 0;
  return hasStrongModulus(key) && divisorBits >= MIN_DSA_DIVISOR_BITS;
}
function hasStrongCurve(key) {
  const curve = key.asymmetricKeyDetails?.namedCurve ?? "";
  return STRONG_CURVES.has(curve);
}
function isFixedStrength() {
  return true;
}
var KEY_FLOORS = {
  rsa: hasStrongModulus,
  "rsa-pss": hasStrongModulus,
  dsa: hasStrongDsaGroup,
  ec: hasStrongCurve,
  ed25519: isFixedStrength,
  ed448: isFixedStrength
};
function isStrongKey(key) {
  const floor = KEY_FLOORS[key.asymmetricKeyType ?? ""];
  if (floor === void 0) return false;
  return floor(key);
}
function isStrongSignature(algorithm) {
  if (algorithm.oid === RSASSA_PSS_OID) return STRONG_PSS_HASH_OIDS.has(algorithm.pssHashOid);
  return STRONG_SIGNATURE_OIDS.has(algorithm.oid);
}
function isLinkAboveFloor(link) {
  const { publicKey } = new X509Certificate(link.raw);
  if (!isStrongKey(publicKey)) return false;
  if (link.issuerCertificate === link) return true;
  const algorithm = readSignatureAlgorithm(link.raw);
  return isStrongSignature(algorithm);
}
function collectChain(link, seen) {
  const chain = [...seen, link];
  const issuer = link.issuerCertificate;
  if (issuer === void 0 || chain.includes(issuer)) return chain;
  return collectChain(issuer, chain);
}
function isServerChainAboveFloor(leaf) {
  try {
    const chain = collectChain(leaf, []);
    return chain.every((link) => isLinkAboveFloor(link));
  } catch {
    return false;
  }
}
function checkServerCertificate(host, cert) {
  const identityError = checkServerIdentity(host, cert);
  if (identityError !== void 0 || isServerChainAboveFloor(cert)) return identityError;
  return new Error(SERVER_CERT_FLOOR_REASON);
}
var ServerCertificateFloor_default = checkServerCertificate;
var SESSION_PROTOCOL_REASON = "server negotiated a TLS version the profile does not allow";
function enforceSessionProtocol(socket, required) {
  if (socket.getProtocol() === required) return true;
  const refusal2 = new Error(SESSION_PROTOCOL_REASON);
  socket.destroy(refusal2);
  return false;
}
function guardSessionProtocol(connection, required) {
  if (required === "") return connection;
  if (connection instanceof TLSSocket) {
    connection.once("secureConnect", () => enforceSessionProtocol(connection, required));
    return connection;
  }
  connection?.destroy(new Error(SESSION_PROTOCOL_REASON));
  return connection;
}
var SessionProtocolAgent = class extends Agent {
  _required;
  /**
   * Creates the agent.
   * @param options - Agent and TLS options.
   * @param required - Protocol every session must settle on; empty accepts any.
   */
  constructor(options, required) {
    super(options);
    this._required = required;
  }
  /**
   * Creates the base agent's TLS socket with the protocol check armed.
   * @param args - The base agent's connection arguments.
   * @returns The armed socket.
   */
  createConnection(...args) {
    const connection = super.createConnection(...args);
    return guardSessionProtocol(connection, this._required);
  }
};
var LOG34 = getDebug(import.meta.url);
var UNSUPPORTED_MSG = "[tls] runtime OpenSSL cannot emit this TLS profile; the bank edge may block requests";
var SSL_OP_TLSEXT_PADDING = 16;
var ANDROID_11_CIPHERS = [
  "@SECLEVEL=0",
  "TLS_AES_128_GCM_SHA256",
  "TLS_AES_256_GCM_SHA384",
  "TLS_CHACHA20_POLY1305_SHA256",
  "ECDHE-ECDSA-AES128-GCM-SHA256",
  "ECDHE-ECDSA-AES256-GCM-SHA384",
  "ECDHE-ECDSA-CHACHA20-POLY1305",
  "ECDHE-RSA-AES128-GCM-SHA256",
  "ECDHE-RSA-AES256-GCM-SHA384",
  "ECDHE-RSA-CHACHA20-POLY1305",
  "ECDHE-RSA-AES128-SHA",
  "ECDHE-RSA-AES256-SHA",
  "AES128-GCM-SHA256",
  "AES256-GCM-SHA384",
  "AES128-SHA",
  "AES256-SHA"
].join(":");
var ANDROID_11_SIGALGS = [
  "ecdsa_secp256r1_sha256",
  "rsa_pss_rsae_sha256",
  "rsa_pkcs1_sha256",
  "ecdsa_secp384r1_sha384",
  "rsa_pss_rsae_sha384",
  "rsa_pkcs1_sha384",
  "rsa_pss_rsae_sha512",
  "rsa_pkcs1_sha512",
  "rsa_pkcs1_sha1"
].join(":");
var ANDROID_11_OKHTTP = {
  options: {
    ciphers: ANDROID_11_CIPHERS,
    sigalgs: ANDROID_11_SIGALGS,
    ecdhCurve: "X25519:P-256:P-384",
    minVersion: "TLSv1.2",
    maxVersion: "TLSv1.3",
    ALPNProtocols: ["http/1.1"],
    requestOCSP: true,
    secureOptions: SSL_OP_TLSEXT_PADDING | constants.SSL_OP_NO_ENCRYPT_THEN_MAC
  },
  expectedJa4: "t13d1513h1_8daaf6152771_eca864cca44a",
  minOpenSsl: [3, 5],
  sessionProtocol: "TLSv1.3"
};
var OPENSSL_HTTP1_CIPHERS = [
  "TLS_AES_256_GCM_SHA384",
  "TLS_CHACHA20_POLY1305_SHA256",
  "TLS_AES_128_GCM_SHA256",
  "ECDHE-ECDSA-AES256-GCM-SHA384",
  "ECDHE-RSA-AES256-GCM-SHA384",
  "ECDHE-ECDSA-AES128-GCM-SHA256",
  "ECDHE-RSA-AES128-GCM-SHA256",
  "ECDHE-ECDSA-CHACHA20-POLY1305",
  "ECDHE-RSA-CHACHA20-POLY1305",
  "ECDHE-ECDSA-AES256-SHA384",
  "ECDHE-RSA-AES256-SHA384",
  "ECDHE-ECDSA-AES128-SHA256",
  "ECDHE-RSA-AES128-SHA256",
  "DHE-RSA-AES256-GCM-SHA384",
  "DHE-RSA-AES128-GCM-SHA256",
  "DHE-RSA-AES256-SHA256",
  "DHE-RSA-AES128-SHA256"
].join(":");
var OPENSSL_HTTP1 = {
  options: {
    ciphers: OPENSSL_HTTP1_CIPHERS,
    minVersion: "TLSv1.2",
    maxVersion: "TLSv1.3",
    ALPNProtocols: ["http/1.1"]
  },
  expectedJa4: "t13d1712h1_ab0a1bf427ad_8e6e362c5eac",
  minOpenSsl: [3, 5],
  sessionProtocol: ""
};
var NODE_DEFAULT = {
  options: {},
  expectedJa4: "",
  minOpenSsl: [0, 0],
  sessionProtocol: ""
};
var TLS_CLIENT_PROFILES = {
  "node-default": NODE_DEFAULT,
  "android-11-okhttp": ANDROID_11_OKHTTP,
  "openssl-http1": OPENSSL_HTTP1
};
var OPENSSL_VERSION_PATTERN = /^(?<major>\d+)\.(?<minor>\d+)/;
var MAJOR_WEIGHT = 1e3;
var UNKNOWN_OPENSSL = { major: "0", minor: "0" };
function scoreOpenSsl(version) {
  const groups = OPENSSL_VERSION_PATTERN.exec(version)?.groups ?? UNKNOWN_OPENSSL;
  return Number(groups.major) * MAJOR_WEIGHT + Number(groups.minor);
}
function getTlsClientProfile(kind) {
  return TLS_CLIENT_PROFILES[kind];
}
function isTlsProfileSupported(kind, openssl) {
  const [major, minor] = TLS_CLIENT_PROFILES[kind].minOpenSsl;
  return scoreOpenSsl(openssl) >= major * MAJOR_WEIGHT + minor;
}
function minOpenSslLabel(kind) {
  return TLS_CLIENT_PROFILES[kind].minOpenSsl.join(".");
}
function warnIfTlsProfileUnsupported(kind, openssl) {
  if (isTlsProfileSupported(kind, openssl)) return false;
  const minimum = minOpenSslLabel(kind);
  LOG34.warn({ tlsProfile: kind, openssl, minimum, message: UNSUPPORTED_MSG });
  return true;
}

// src/Scrapers/Pipeline/Strategy/Fetch/Mtls/MtlsTransport.ts
function toCertOptions(clientCert) {
  if (clientCert === false) return {};
  return { cert: clientCert.cert, key: clientCert.key };
}
function buildMtlsAgent(clientCert, tlsProfile = "node-default") {
  const { options, sessionProtocol } = getTlsClientProfile(tlsProfile);
  const certOptions = toCertOptions(clientCert);
  const checkServerIdentity2 = ServerCertificateFloor_default;
  const agentOptions = { ...options, ...certOptions, checkServerIdentity: checkServerIdentity2, keepAlive: false };
  return new SessionProtocolAgent(agentOptions, sessionProtocol);
}
var MtlsTransport_default = buildMtlsAgent;

// src/Scrapers/Pipeline/Mediator/Api/ApiMediator.nodeTransport.ts
function resolveTransportCert(args) {
  if (args.requiresClientCert !== true) return false;
  const resolver = args.staticClientCert;
  if (resolver === void 0)
    throw new ScraperError("requiresClientCert set without a certificate resolver");
  return resolver();
}
function profileOf(args) {
  const tlsProfile = args.tlsProfile ?? "node-default";
  warnIfTlsProfileUnsupported(tlsProfile, process.versions.openssl);
  return tlsProfile;
}
function agentBuilderFor(tlsProfile) {
  const build = (cert) => MtlsTransport_default(cert, tlsProfile);
  return build;
}
function fixedTransportSource(args, buildAgent) {
  const clientCert = resolveTransportCert(args);
  const agent = buildAgent(clientCert);
  const presented = presentedOf(clientCert);
  const source = fixedAgentSource(agent, presented);
  return { source, control: false };
}
function buildTransportSource(args) {
  const tlsProfile = profileOf(args);
  const buildAgent = agentBuilderFor(tlsProfile);
  if (args.clientCert === void 0) return fixedTransportSource(args, buildAgent);
  return createClientCertHolder(args.clientCert.origin, buildAgent);
}
var ApiMediator_nodeTransport_default = buildTransportSource;

// src/Scrapers/Pipeline/Mediator/Api/ApiMediator.factories.ts
function assertNoUnsupportedIntegrity(args) {
  if (args.responseIntegrity !== void 0)
    throw new ScraperError("response integrity unsupported");
  return true;
}
function applyStaticAuth(mediator, args) {
  if (args.staticAuth !== void 0) mediator.setRawAuth(args.staticAuth);
  return mediator;
}
function nativePolicies(args) {
  const { redirectPolicy, statusPolicy, mediaTypes } = args;
  const wire = { redirectPolicy, statusPolicy, mediaTypes };
  const privacy = { omitBankText: args.omitBankText };
  const decoding = { strictUtf8: args.strictUtf8, responseIntegrity: args.responseIntegrity };
  const timing = { timeoutMs: NETWORK_FETCH_TIMEOUT_MS, defaultHeaders: CAPPED_DEFAULT_HEADERS };
  const retries = { isConnectRetryDisabled: args.isConnectRetryDisabled };
  return { ...wire, ...privacy, ...decoding, ...timing, ...retries };
}
function graphqlPolicies(args) {
  return nativePolicies(args);
}
function buildGraphQL(args) {
  const headers = args.graphqlHeaders ?? {};
  return Reflect.construct(GraphQLFetchStrategy_default, [args.graphqlUrl, headers, graphqlPolicies(args)]);
}
function buildFetchStrategies(args) {
  const constructArgs = [args.identityBaseUrl, nativePolicies(args)];
  const fetch = Reflect.construct(NativeFetchStrategy, constructArgs);
  return { fetch, gql: buildGraphQL(args) };
}
function attachCookieSession(mediator, session) {
  if (session.cookies === void 0) return mediator;
  return Object.assign(mediator, { cookies: session.cookies });
}
function assembleNodeMediator(args, strategies) {
  const session = withCookieSession(strategies.fetch, args);
  const mediator = ApiMediator_factory_default(args.bankHint, session.transport, strategies.gql);
  applyStaticAuth(mediator, args);
  return attachCookieSession(mediator, session);
}
function createNativeApiMediator(args) {
  const strategies = buildFetchStrategies(args);
  return assembleNodeMediator(args, strategies);
}
function buildMtlsStrategies(args, source) {
  const fetch = Reflect.construct(MtlsFetchStrategy_default, [args.identityBaseUrl, source, args.mtls]);
  const settings = { headers: args.graphqlHeaders ?? {}, options: args.mtls };
  const gql = Reflect.construct(MtlsGraphQLFetchStrategy_default, [args.graphqlUrl, source, settings]);
  return { fetch, gql };
}
function attachClientCert(mediator, control) {
  if (control === false) return mediator;
  return Object.assign(mediator, { clientCert: control });
}
function createMtlsApiMediator(args) {
  assertNoUnsupportedIntegrity(args);
  const transport = ApiMediator_nodeTransport_default(args);
  const strategies = buildMtlsStrategies(args, transport.source);
  const mediator = assembleNodeMediator(args, strategies);
  return attachClientCert(mediator, transport.control);
}

// src/Scrapers/Pipeline/Core/TransportRules.ts
var TRANSPORT_CONFLICT_MSG = "Conflicting headless transport: node:https (client cert / TLS profile) and native fetch are mutually exclusive";
var TRANSPORT_MISSING_MSG = "Missing headless transport: declare nativeFetch, a client cert or a TLS profile";
function usesNodeTls(wiring) {
  const { tlsProfile, clientCert } = wiring.transport;
  if (wiring.requiresClientCert) return true;
  return tlsProfile !== void 0 || clientCert !== void 0;
}
function usesNativeFetch(wiring) {
  return wiring.nativeFetch;
}
var TRANSPORT_RULES = [
  { kind: "node-tls", applies: usesNodeTls },
  { kind: "native", applies: usesNativeFetch }
];
var TRANSPORT_DECLARATIONS = [usesNodeTls, usesNativeFetch];
function assertSingleTransport(companyId, wiring) {
  const declared = TRANSPORT_DECLARATIONS.filter((isDeclared) => isDeclared(wiring));
  if (declared.length > 1) throw new ScraperError(`${TRANSPORT_CONFLICT_MSG} (${companyId})`);
  return true;
}
function pickTransportKind(companyId, wiring) {
  const match = TRANSPORT_RULES.find((rule) => rule.applies(wiring));
  if (match === void 0) throw new ScraperError(`${TRANSPORT_MISSING_MSG} (${companyId})`);
  return match.kind;
}

// src/Scrapers/Pipeline/Core/ApiMediatorWiring.ts
function toWiringFlags(cfg) {
  return {
    requiresClientCert: cfg.requiresClientCert === true,
    nativeFetch: cfg.nativeFetch === true,
    sessionCookies: cfg.sessionCookies === true,
    isBankTextOmitted: cfg.omitBankText !== false
  };
}
function toWiringTransport(cfg) {
  const { redirectPolicy, statusPolicy, mediaTypes, responseIntegrity } = cfg;
  const policies = { redirectPolicy, statusPolicy, mediaTypes, strictUtf8: cfg.strictUtf8 };
  const options = toWiringOptions(cfg);
  return { ...options, ...policies, responseIntegrity };
}
function toWiringOptions(cfg) {
  const { tlsProfile, clientCert, cookieDomains, isConnectRetryDisabled, staticClientCert } = cfg;
  return { tlsProfile, clientCert, cookieDomains, isConnectRetryDisabled, staticClientCert };
}
function toApiWiring(cfg) {
  const flags = toWiringFlags(cfg);
  const transport = toWiringTransport(cfg);
  const { identityBase, graphql, graphqlHeaders, staticAuth } = cfg;
  const urls = { identity: identityBase, graphql, graphqlHeaders, staticAuth };
  return { ...urls, transport, ...flags };
}
function resolveApiWiring(companyId) {
  const config = resolvePipelineBankConfig(companyId);
  if (config === false || !config.transport) return false;
  return toApiWiring(config.transport);
}
function toIdentityArgs(companyId, wiring) {
  return { bankHint: companyId, identityBaseUrl: wiring.identity };
}
function toGraphqlArgs(wiring) {
  const { graphql, graphqlHeaders, staticAuth } = wiring;
  return { graphqlUrl: graphql, graphqlHeaders, staticAuth };
}
function toTransportArgs(wiring) {
  return {
    ...wiring.transport,
    requiresClientCert: wiring.requiresClientCert,
    sessionCookies: wiring.sessionCookies,
    omitBankText: wiring.isBankTextOmitted
  };
}
function buildMediatorArgsForWiring(companyId, wiring) {
  const identityArgs = toIdentityArgs(companyId, wiring);
  const graphqlArgs = toGraphqlArgs(wiring);
  const transportArgs = toTransportArgs(wiring);
  return { ...identityArgs, ...graphqlArgs, ...transportArgs };
}
var MEDIATOR_FACTORIES = {
  "node-tls": createMtlsApiMediator,
  native: createNativeApiMediator
};
function selectApiMediator(companyId, wiring, mtls) {
  assertSingleTransport(companyId, wiring);
  const args = { ...buildMediatorArgsForWiring(companyId, wiring), mtls };
  const kind = pickTransportKind(companyId, wiring);
  return MEDIATOR_FACTORIES[kind](args);
}
function resolveApiMediator2(descriptor) {
  const wiring = resolveApiWiring(descriptor.options.companyId);
  if (wiring === false) return none();
  const apiMediator = selectApiMediator(descriptor.options.companyId, wiring, descriptor.mtls);
  return some(apiMediator);
}

// src/Scrapers/Pipeline/Core/PipelineContextFactory.ts
function resolveCoreDeps(descriptor, credentials) {
  const companyId = descriptor.options.companyId;
  const logger = getDebug(`pipeline-${companyId}`);
  const resolved = resolvePipelineBankConfig(companyId);
  const config = resolved || { urls: { base: "" } };
  return { options: descriptor.options, credentials, companyId, logger, config };
}
function emptySlots() {
  return {
    windowEnd: none(),
    scrape: none(),
    durableAuth: none(),
    balanceResolution: none()
  };
}
function buildInitialContext(descriptor, credentials) {
  const core = resolveCoreDeps(descriptor, credentials);
  const apiMediator = resolveApiMediator2(descriptor);
  const slots = emptySlots();
  return { ...core, apiMediator, ...slots };
}
var PipelineContextFactory_default = buildInitialContext;

// src/Scrapers/Pipeline/Core/PipelineResult.ts
var EMPTY_BALANCE_MAP = /* @__PURE__ */ new Map();
function readBalanceResolution(ctx) {
  if (!ctx.balanceResolution.has) return EMPTY_BALANCE_MAP;
  return ctx.balanceResolution.value;
}
function combineWithBalance(account, balanceMap) {
  const resolved = balanceMap.get(account.accountNumber);
  if (resolved === void 0) return account;
  return { ...account, balance: resolved };
}
function extractAccounts8(ctx) {
  if (!ctx.scrape.has) return [];
  const balanceMap = readBalanceResolution(ctx);
  return ctx.scrape.value.accounts.map(
    (acc) => combineWithBalance(acc, balanceMap)
  );
}
function extractPersistentOtpToken(ctx) {
  if (ctx.durableAuth.has) return ctx.durableAuth.value.persistentOtpToken;
  return "";
}
function extractSuccess(ctx) {
  const base = {
    success: true,
    accounts: extractAccounts8(ctx)
  };
  const durable = extractPersistentOtpToken(ctx);
  if (durable.length > 0) base.persistentOtpToken = durable;
  return base;
}
function toResult(result) {
  if (result.success) return extractSuccess(result.value);
  return toLegacy(result);
}
var PipelineResult_default = toResult;

// src/Scrapers/Pipeline/Core/Executor/CleanupDiagnostic.ts
var CODE_SHAPES = [
  /^E[A-Z0-9_]{2,30}$/,
  /^UND_ERR_[A-Z0-9_]{1,30}$/,
  /^ERR_[A-Z0-9_]{2,40}$/,
  /^CERT_[A-Z0-9_]{2,30}$/,
  /^UNABLE_TO_[A-Z0-9_]{2,40}$/,
  /^(?:DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN)$/
];
function reportableCauseCode(error) {
  const code = errorCauseCodeOf(error);
  const hasKnownShape = CODE_SHAPES.some((shape) => shape.test(code));
  return hasKnownShape ? code : "";
}
function buildCleanupWarning(error) {
  return {
    event: "cleanup-failed",
    resource: "api-mediator",
    errorName: errorNameOf(error),
    causeCode: reportableCauseCode(error)
  };
}
function reportCleanupFailure(ctx, error) {
  try {
    const fields = buildCleanupWarning(error);
    ctx.logger.warn(fields, "api-mediator disposal failed");
  } catch {
  }
  return true;
}
var CleanupDiagnostic_default = reportCleanupFailure;

// src/Scrapers/Pipeline/Core/PipelineTraceService.ts
var OUTCOME = { true: "OK", false: "FAIL" };
function buildPhaseIndex(index, total) {
  return `${String(index + 1)}/${String(total)}`;
}
function traceStart(logger, name, indexTag) {
  logger.debug({ phase: name, action: "START", index: indexTag });
  return true;
}
function traceResult(ctx) {
  const action = OUTCOME[String(ctx.isSuccess)];
  ctx.logger.debug({ phase: ctx.name, action, index: ctx.indexTag });
  return true;
}

// src/Scrapers/Pipeline/Core/Executor/PipelineReducer.ts
async function runPhase(tracker, ctx, index) {
  const result = await tracker.phases[index].run(ctx);
  if (isOk(result)) tracker.lastCtx = result.value;
  return result;
}
function primePhaseState(step, logger) {
  setActivePhase(step.name);
  setActiveStage("PRE");
  traceStart(logger, step.name, step.tag);
  return true;
}
function buildStep(tracker, index) {
  const name = tracker.phases[index].name;
  const tag = buildPhaseIndex(index, tracker.phases.length);
  return { name, tag, index };
}
function traceOutcome(ctx, step, result) {
  const isSuccess = isOk(result);
  traceResult({ logger: ctx.logger, name: step.name, indexTag: step.tag, isSuccess });
  return result;
}
async function executeTracedPhase(tracker, ctx, index) {
  const step = buildStep(tracker, index);
  primePhaseState(step, ctx.logger);
  const result = await runPhase(tracker, ctx, index);
  return traceOutcome(ctx, step, result);
}
function abortRefusal() {
  const signal = currentAbortSignal();
  if (signal === false || !signal.aborted) return false;
  return fail("TIMEOUT" /* Timeout */, "scrape aborted");
}
async function reducePhases(tracker, ctx, index) {
  const aborted = abortRefusal();
  if (aborted !== false) return aborted;
  if (index >= tracker.phases.length) return succeed(ctx);
  return runNextPhase(tracker, ctx, index);
}
function failedPhase(result) {
  const aborted = abortRefusal();
  return aborted === false ? result : aborted;
}
async function runNextPhase(tracker, ctx, index) {
  const result = await executeTracedPhase(tracker, ctx, index);
  return isOk(result) ? reducePhases(tracker, result.value, index + 1) : failedPhase(result);
}
function wrapError(error) {
  const message = toErrorMessage(error) || "Unknown pipeline error";
  return fail("GENERIC" /* Generic */, message);
}

// src/Scrapers/Pipeline/Core/Executor/PipelineExecutor.ts
var MAX_TIMER_MS2 = 2147483647;
async function tryDispose(ctx, disposeFn) {
  try {
    await disposeFn?.();
  } catch (error) {
    CleanupDiagnostic_default(ctx, error);
  }
}
async function disposeApiMediatorSafe(ctx) {
  if (ctx.apiMediator.has) await tryDispose(ctx, ctx.apiMediator.value.dispose);
}
function caughtPhaseFailure(error) {
  const failure = wrapError(error);
  return failedPhase(failure);
}
async function runGuardedPhases(tracker, initialCtx) {
  try {
    return await reducePhases(tracker, initialCtx, 0);
  } catch (error) {
    return caughtPhaseFailure(error);
  }
}
async function finishRun(ctx) {
  await disposeApiMediatorSafe(ctx);
  retireRunLogger();
}
async function runWithCleanup(tracker, initialCtx) {
  try {
    return await runGuardedPhases(tracker, initialCtx);
  } finally {
    await finishRun(tracker.lastCtx);
  }
}
function retireLoggerOnThrow(build) {
  try {
    return build();
  } catch (error) {
    retireRunLogger();
    throw error;
  }
}
function buildReadyContext(descriptor, credentials) {
  const build = () => PipelineContextFactory_default(descriptor, credentials);
  const initialCtx = retireLoggerOnThrow(build);
  registerOrFail(initialCtx);
  return initialCtx;
}
function startReduction(descriptor, credentials) {
  const initialCtx = buildReadyContext(descriptor, credentials);
  const tracker = { phases: descriptor.phases, lastCtx: initialCtx };
  return runWithCleanup(tracker, initialCtx);
}
async function runInsideScope(descriptor, credentials) {
  try {
    return await startReduction(descriptor, credentials);
  } catch (error) {
    return wrapError(error);
  }
}
function deadlineSignals(deadlineMs) {
  if (deadlineMs === void 0) return [];
  if (!Number.isFinite(deadlineMs) || deadlineMs <= 0) return [];
  const wholeMs = Math.floor(deadlineMs);
  const ms = Math.min(wholeMs, MAX_TIMER_MS2);
  return [AbortSignal.timeout(ms)];
}
function runAbortSignal(options) {
  const signals = [...deadlineSignals(options.deadlineMs)];
  if (options.signal !== void 0) signals.push(options.signal);
  if (signals.length === 0) return false;
  return AbortSignal.any(signals);
}
function runInBankContext(descriptor, credentials, env) {
  const run = () => runInsideScope(descriptor, credentials);
  const signal = runAbortSignal(descriptor.options);
  return runWithBankContext(descriptor.options.companyId, run, { env, signal });
}
function registerOrFail(ctx) {
  const isKnown = isKnownBankSlug(ctx.companyId);
  if (isKnown) return true;
  const slug = ctx.companyId;
  const reason = `companyId="${slug}" is not a known TraceConfig slug`;
  throw new ScraperError(`[PipelineExecutor] No run without bank \u2014 ${reason}.`);
}
async function executePipeline(descriptor, credentials, env = readEnvironment()) {
  return PipelineResult_default(await runInBankContext(descriptor, credentials, env));
}
var PipelineExecutor_default = executePipeline;

// src/Scrapers/Pipeline/Core/PipelineScraper.ts
var SCRAPE_PROGRESS = "SCRAPE_PROGRESS";
function snapshotOptions(options) {
  const signal = options.signal;
  try {
    const time = Date.prototype.getTime.call(options.startDate);
    return { ...options, startDate: new Date(time), signal };
  } catch {
    return { ...options, signal };
  }
}
function enrichedCredentials(descriptor, credentials) {
  if (descriptor.enrichCredentials === void 0) return succeed(credentials);
  return descriptor.enrichCredentials(credentials);
}
async function runEnriched(descriptor, credentials) {
  const enriched = enrichedCredentials(descriptor, credentials);
  if (!isOk(enriched)) return toLegacy(enriched);
  return PipelineExecutor_default(descriptor, enriched.value);
}
var PipelineScraper = class {
  _emitter = new EventEmitter();
  _options;
  _buildPipeline;
  /**
   * Create a PipelineScraper.
   * @param options - Scraper configuration.
   * @param buildPipeline - Factory that builds the pipeline descriptor.
   */
  constructor(options, buildPipeline) {
    this._options = options;
    this._buildPipeline = buildPipeline;
  }
  /**
   * Run the full scrape lifecycle via pipeline.
   * @param credentials - User bank credentials.
   * @returns Legacy result shape.
   */
  async scrape(credentials) {
    const options = snapshotOptions(this._options);
    const buildResult = this._buildPipeline(options);
    if (!isOk(buildResult)) return toLegacy(buildResult);
    return runDescriptor(buildResult.value, credentials);
  }
  /**
   * Register a listener for scrape progress events.
   * @param func - Callback receiving company ID and progress payload.
   * @returns True after registration.
   */
  onProgress(func) {
    this._emitter.on(SCRAPE_PROGRESS, func);
  }
};
function refuseNonObject(credentials) {
  if (credentials !== null && typeof credentials === "object") return false;
  const failure = fail("GENERIC" /* Generic */, "credentials must be an object");
  return toLegacy(failure);
}
function normalizedWithBoundary(descriptor, credentials) {
  const normalized = CredentialAliases_default(credentials);
  const boundary = BoundaryValidation_default(descriptor.options, normalized, descriptor.credentialPolicy);
  if (!isOk(boundary)) return boundary;
  return succeed(normalized);
}
async function runDescriptor(descriptor, credentials) {
  const refused2 = refuseNonObject(credentials);
  if (refused2 !== false) return refused2;
  const ready = normalizedWithBoundary(descriptor, credentials);
  if (!isOk(ready)) return toLegacy(ready);
  return runEnriched(descriptor, ready.value);
}
var PipelineScraper_default = PipelineScraper;

// src/Scrapers/Registry/Factory.ts
function createScraper(options) {
  const pipelineFactory = PipelineRegistry_default[options.companyId];
  if (!pipelineFactory) throw new ScraperError(`unknown company id ${options.companyId}`);
  return new PipelineScraper_default(options, pipelineFactory);
}

export { CompanyTypes, SCRAPERS, ScraperErrorTypes, ScraperProgressTypes, TransactionStatuses, TransactionTypes, createScraper };
//# sourceMappingURL=index.mjs.map
//# sourceMappingURL=index.mjs.map