const PolicyEngine = require("login.dfe.policy-engine");
const config = require("../../infrastructure/config");
const { getServiceRaw } = require("login.dfe.api-client/services");
const { getOrganisationRaw } = require("login.dfe.api-client/organisations");
const {
  getUserDetails,
  getUserServiceRoles,
  getReturnUrl,
} = require("./utils");

// policy-engine bundles its own api-client copy; register it once, here only.
const policyEngine = new PolicyEngine(config, { registerApiClient: true });

const getViewModel = async (req) => {
  const user = await getUserDetails(req);
  const organisation = await getOrganisationRaw({
    by: { organisationId: req.params.oid },
  });
  const service = await getServiceRaw({
    by: { serviceId: req.params.sid },
  });
  const policyResult = await policyEngine.getPolicyApplicationResultsForUser(
    req.params.uid.startsWith("inv-") ? undefined : req.params.uid,
    req.params.oid,
    [req.params.sid],
    req.id,
  );
  const serviceRoles = policyResult[0].rolesAvailableToUser.sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  const manageRolesForService = await getUserServiceRoles(req);

  return {
    csrfToken: req.csrfToken(),
    service,
    serviceRoles,
    selectedRoles: [],
    user,
    backLink: getReturnUrl(
      req.query,
      `/services/${req.params.sid}/users/${req.params.uid}/organisations`,
    ),
    organisation,
    validationMessages: {},
    serviceId: req.params.sid,
    userRoles: manageRolesForService,
    currentNavigation: "users",
  };
};

const get = async (req, res) => {
  const model = await getViewModel(req);
  if (
    model.organisation.category?.id === "054" &&
    model.service.relyingParty?.client_id !== "ukRlp"
  ) {
    return res.redirect(
      getReturnUrl(
        req.query,
        `/services/${req.params.sid}/users/${req.params.uid}/organisations`,
      ),
    );
  }
  return res.render("services/views/associateService", model);
};

const post = async (req, res) => {
  let selectedRoles = req.body.role ? req.body.role : [];
  if (!(selectedRoles instanceof Array)) {
    selectedRoles = [req.body.role];
  }

  const [organisation, service] = await Promise.all([
    getOrganisationRaw({ by: { organisationId: req.params.oid } }),
    getServiceRaw({ by: { serviceId: req.params.sid } }),
  ]);
  if (
    organisation?.category?.id === "054" &&
    service?.relyingParty?.client_id !== "ukRlp"
  ) {
    return res.redirect(
      getReturnUrl(
        req.query,
        `/services/${req.params.sid}/users/${req.params.uid}/organisations`,
      ),
    );
  }

  const uid =
    req.params.uid && !req.params.uid.startsWith("inv-")
      ? req.params.uid
      : undefined;
  const policyValidationResult = await policyEngine.validate(
    uid,
    req.params.oid,
    req.params.sid,
    selectedRoles,
    req.id,
  );
  if (policyValidationResult.length > 0) {
    const model = await getViewModel(req);
    const roles = {};
    model.service.roles = selectedRoles.map((x) => {
      roles[x] = { id: x };
      return roles;
    });
    model.validationMessages.roles = policyValidationResult.map(
      (x) => x.message,
    );
    return res.render("services/views/associateService", model);
  }

  req.session.service = {
    roles: selectedRoles,
  };

  return res.redirect(getReturnUrl(req.query, "confirm-associate-service"));
};

module.exports = {
  get,
  post,
};
