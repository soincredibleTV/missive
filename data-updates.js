const PROXY_URL = 'https://us-central1-missive-ss-integration.cloudfunctions.net/smartSuiteProxy';
const DEALS_TABLE = '64bea2c89335ca76865eedef';

async function callGoogleFunction(endpoint, method, data) {
    const response = await fetch(PROXY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint, method, data })
    });
    if (!response.ok) {
        throw new Error('HTTP error! Status: ' + response.status);
    }
    return response.json();
}

async function updateChecklistField(currentChecklist, currentRecordId) {
    const endpoint = `/api/v1/applications/${DEALS_TABLE}/records/${currentRecordId}`;
    return callGoogleFunction(endpoint, 'PATCH', { recordId: currentRecordId, fields: { s7ea226547: currentChecklist } });
}

async function updateSmartSuiteField(recordId, fieldId, newValue) {
    const endpoint = `/api/v1/applications/${DEALS_TABLE}/records/${recordId}`;
    try {
        await callGoogleFunction(endpoint, 'PATCH', { recordId, fields: { [fieldId]: newValue } });
    } catch (error) {
        console.error(`Error updating field ${fieldId}: ` + error.message);
        throw error;
    }
}

// Log a quote, counter-offer or agreement. Returns the deal's updated offer list.
async function createOffer(offer) {
    const result = await callGoogleFunction('offers', 'POST', { action: 'createOffer', offer });
    return result.offers || [];
}

// Confirm or dismiss a Claude-suggested round. Returns the updated offer list.
async function reviewOffer(dealId, offerId, review) {
    const result = await callGoogleFunction('offers', 'POST', { action: 'reviewOffer', dealId, offerId, review });
    return result.offers || [];
}

// Save several editable deal fields at once (e.g. Lost Reason + Lost Notes).
async function updateDealFields(recordId, fields) {
    return callGoogleFunction(`/api/v1/applications/${DEALS_TABLE}/records/${recordId}`, 'PATCH', { recordId, fields });
}

export { callGoogleFunction, updateChecklistField, updateSmartSuiteField, createOffer, reviewOffer, updateDealFields };
