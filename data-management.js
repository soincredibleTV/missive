import { callGoogleFunction, updateChecklistField, updateSmartSuiteField } from './data-updates.js';

let currentConversationId = null;
let currentRecordId = null;
let currentChecklist = null;

function resetCard() {
    const title = document.getElementById('card-title');
    const status = document.getElementById('card-status');
    const stage = document.getElementById('card-stage');
    const tasks = document.getElementById('card-tasks');
    const linkButton = document.getElementById('card-link-button');
    if (title && status && tasks && stage && linkButton) {
        title.textContent = 'Loading...';
        status.className = 'status open';
        stage.className = 'stage outreach';
        tasks.innerHTML = '<li>Loading...</li>';
        linkButton.style.display = 'none';
        linkButton.href = '#';
    } else {
        console.error('resetCard: Elements not found!');
    }
}

function toggleVisibility(visible) {
    const card = document.getElementById('data-card');
    const noRecords = document.getElementById('no-records');
    if (card && noRecords) {
        card.style.display = visible ? 'block' : 'none';
        noRecords.style.display = visible ? 'none' : 'block';
    } else {
        console.error('toggleVisibility: Elements not found!');
    }
}

function updateStatusClass(newStatus) {
    const statusElement = document.getElementById('card-status');
    if (statusElement) {
        statusElement.className = 'status ' + newStatus;
    }
}

function updateStageClass(newStage) {
    const stageElement = document.getElementById('card-stage');
    if (stageElement) {
        stageElement.className = 'stage ' + newStage;
    }
}

async function fetchFromGoogleCloud(conversationId) {
    try {
        const endpoint = '/api/v1/applications/64bea2c89335ca76865eedef/records/list/';
        const method = 'POST';
        const data = { limit: 2 };
        const result = await callGoogleFunction(endpoint, method, { ...data, filter: { missiveId: conversationId } });
        if (result.items.length === 0) {
            toggleVisibility(false);
        } else {
            currentRecordId = result.items[0].id;
            currentChecklist = result.items[0].s7ea226547;
            updateCard(result.items[0]);
        }
    } catch (error) {
        console.error(error.message);
        toggleVisibility(false);
    }
}

function updateCard(item) {
    const titleElement = document.getElementById('card-title');
    const statusElement = document.getElementById('card-status');
    const stageElement = document.getElementById('card-stage');
    const linkButton = document.getElementById('card-link-button');
    const dealTalentLink = document.getElementById('deal-talent-link');
    const deliverablesElement = document.getElementById('card-deliverables');

    if (titleElement) titleElement.textContent = item.title || item.s78ba1a556 || 'No Title';
    if (statusElement) {
        statusElement.value = item.sb2ebbc694?.value || 'backlog';
        if (statusElement.selectedIndex >= 0) updateStatusClass(statusElement.options[statusElement.selectedIndex].className);
    }
    if (stageElement) {
        stageElement.value = item.status?.value || 'adb874ab-d993-4ea5-bcb7-6d8ef8702eac';
        if (stageElement.selectedIndex >= 0) updateStageClass(stageElement.options[stageElement.selectedIndex].className);
    }
    if (linkButton) {
        linkButton.style.display = 'inline-block';
        linkButton.href = item.s3e0bfef87 || '#';
        linkButton.innerHTML = '<span>Open Deal in SmartSuite →</span>';
    }
    if (dealTalentLink && item.s08idf3s) {
        dealTalentLink.href = `https://app.smartsuite.com/sg1uylnz/solution/64bea2c89335ca76865eede2/64c78e3dbca0f13bc0c74d02/677c4c18bbf5c33572a47406?editRecord=${item.s08idf3s}`;
        dealTalentLink.style.display = 'inline-block'; 
        dealTalentLink.textContent = 'Open Deal Talent'; 
    }
    if (deliverablesElement) {
        deliverablesElement.textContent = item.sb331e5b68 || 'No Deliverables';
    }
    const tasksElement = document.getElementById('card-tasks');
    tasksElement.innerHTML = '';
    item.s7ea226547?.items.forEach(task => {
        const li = document.createElement('li');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = task.completed;
        checkbox.dataset.taskId = task.id;
        checkbox.addEventListener('change', async (event) => {
            const checkbox = event.target;
            const taskId = checkbox.dataset.taskId;
            const newCompletedStatus = checkbox.checked;
            const previousChecklist = { ...currentChecklist };
            const now = new Date().toISOString();
            currentChecklist.items = currentChecklist.items.map(item => {
                if (item.id === taskId) {
                    return { ...item, completed: newCompletedStatus, completed_at: newCompletedStatus ? now : null };
                }
                return item;
            });
            currentChecklist.completed_items = currentChecklist.items.filter(item => item.completed).length;

            try {
                await updateChecklistField(currentChecklist, currentRecordId, taskId, newCompletedStatus);
                console.log('Checklist updated for task ' + taskId);
            } catch (error) {
                console.error('Failed to update task: ', error);
                currentChecklist = previousChecklist;
            }
        });
        const span = document.createElement('span');
        span.innerHTML = task.content.preview;
        li.appendChild(checkbox);
        li.appendChild(span);
        tasksElement.appendChild(li);
    });
}

document.addEventListener('DOMContentLoaded', function() {
    Missive.on('change:conversations', (ids) => {
        Missive.fetchConversations(ids).then((conversations) => {
            if (conversations.length !== 1) {
                resetCard();
                toggleVisibility(false);
                return;
            }
            const conversationId = conversations[0].id;
            if (currentConversationId === conversationId) return;
            currentConversationId = conversationId;
            resetCard();
            toggleVisibility(true);
            fetchFromGoogleCloud(conversationId);
        });
    });

    document.getElementById('card-status').addEventListener('change', (event) => {
        const newValue = event.target.value;
        updateSmartSuiteField(currentRecordId, 'sb2ebbc694', newValue);
        updateStatusClass(event.target.options[event.target.selectedIndex].className);
    });

    document.getElementById('card-stage').addEventListener('change', (event) => {
        const newValue = event.target.value;
        updateSmartSuiteField(currentRecordId, 'status', newValue);
        updateStageClass(event.target.options[event.target.selectedIndex].className);
    });

    document.getElementById('refresh-button').addEventListener('click', function() {
        resetCard();
        toggleVisibility(true);
        if (currentConversationId) {
            fetchFromGoogleCloud(currentConversationId);
        }
    });
});

export { resetCard, toggleVisibility, updateStatusClass, updateStageClass, fetchFromGoogleCloud, updateCard };
