(() => {
  const form = document.querySelector("#casting-form");
  const fields = document.querySelector("#casting-fields");
  const submit = document.querySelector("#casting-submit");
  const status = document.querySelector("#casting-status");
  const name = document.querySelector("#casting-name");
  const contact = document.querySelector("#casting-contact");
  const adult = document.querySelector("#casting-adult");
  const contactError = document.querySelector("#contact-error");
  const ageError = document.querySelector("#age-error");

  const endpoint = form.dataset.endpoint;
  if (!endpoint || !globalThis.crypto?.randomUUID) return;

  const source = new URLSearchParams(location.search).get("src");
  const knownSources = new Set(["flyer", "facebook", "escs", "nova-fcsh", "iscte", "ulisboa", "iseg", "ipl"]);
  const retryMessage = "Não foi possível confirmar o envio. Os teus dados continuam no formulário. Tenta novamente.";
  let sending = false;
  let applicationId = crypto.randomUUID();

  fields.disabled = false;
  status.textContent = "";

  function showStatus(state, message) {
    status.dataset.state = state;
    status.textContent = message;
  }

  function showFieldError(input, error, message) {
    input.setAttribute("aria-invalid", message ? "true" : "false");
    error.textContent = message;
    error.hidden = !message;
  }

  function isContactValid(value) {
    const email = /^[^@\s,;\x00-\x1f\x7f]+@[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)+$/i;
    const phone = /^\+?[\d() .\u00a0\u202f\u2010-\u2015-]+$/;
    if (email.test(value)) return true;
    if (!phone.test(value)) return false;
    const digits = value.replace(/\D/g, "");
    const number = value.startsWith("+") ? digits : digits.replace(/^00/, "");
    return number.length >= 7 && number.length <= 15;
  }

  form.addEventListener("input", (event) => {
    applicationId = crypto.randomUUID();
    if (event.target === contact) showFieldError(contact, contactError, "");
    if (event.target === adult) showFieldError(adult, ageError, "");
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending || fields.disabled) return;

    const value = contact.value.trim();
    const validContact = isContactValid(value) && value.length <= contact.maxLength;
    showFieldError(contact, contactError, validContact ? "" : "Indica um número ou um e-mail válido.");
    showFieldError(adult, ageError, adult.checked ? "" : "Confirma que tens 18 anos ou mais.");
    if (!validContact || !adult.checked) {
      status.textContent = "";
      (validContact ? adult : contact).focus();
      return;
    }

    const payload = {
      id: applicationId,
      name: name.value.trim(),
      contact: value,
      adult: adult.checked,
      website: form.elements.website.value,
      source: knownSources.has(source) ? source : null,
    };

    sending = true;
    fields.disabled = true;
    form.setAttribute("aria-busy", "true");
    submit.textContent = "A enviar…";
    showStatus("sending", "A enviar a tua candidatura.");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let accepted = false;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        cache: "no-store",
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (response.status === 429) {
        showStatus("error", "Houve demasiadas tentativas. Espera um minuto e volta a enviar.");
        return;
      }

      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error("Submission not confirmed");

      accepted = true;
      form.reset();
      form.hidden = true;
      showStatus("success", "Obrigada pela tua candidatura! Entraremos em contacto contigo em breve.");
      status.focus();
    } catch {
      showStatus("error", retryMessage);
    } finally {
      clearTimeout(timeout);
      sending = false;
      form.removeAttribute("aria-busy");
      if (!accepted) {
        fields.disabled = false;
        submit.textContent = "Enviar candidatura";
      }
    }
  });
})();
