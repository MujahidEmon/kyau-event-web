import { api } from "../api";
import { listParams, unwrap, unwrapList } from "./helpers";

export async function getCertificateConfig(eventId) {
  return unwrap(await api.get(`/events/${eventId}/certificate-config`));
}

export async function putCertificateConfig(eventId, body) {
  return unwrap(await api.put(`/events/${eventId}/certificate-config`, body));
}

export async function listEventCertificates(eventId, params = {}) {
  return unwrapList(
    await api.get(`/events/${eventId}/certificates`, { params: listParams(params) }),
  );
}

export async function listEligibleCertificates(eventId, params = {}) {
  return unwrapList(
    await api.get(`/events/${eventId}/certificates/eligible`, { params: listParams(params) }),
  );
}

export async function getRegistrationCertificate(registrationId) {
  return unwrap(await api.get(`/registrations/${registrationId}/certificate`));
}

export async function issueCertificate(registrationId) {
  return unwrap(await api.post(`/registrations/${registrationId}/certificate`));
}

export async function bulkIssueCertificates(eventId) {
  return unwrap(await api.post(`/events/${eventId}/certificates/bulk`));
}

export async function revokeCertificate(certificateId, reason) {
  return unwrap(await api.post(`/certificates/${certificateId}/revoke`, { reason }));
}

export async function reissueCertificate(certificateId) {
  return unwrap(await api.post(`/certificates/${certificateId}/reissue`));
}

export async function downloadCertificate(certificateId) {
  const response = await api.get(`/certificates/${certificateId}/download`, {
    responseType: "blob",
  });
  return response.data;
}

export async function verifyCertificate(code) {
  return unwrap(await api.get(`/certificates/verify/${code}`, { skipAuthRefresh: true }));
}
