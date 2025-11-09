// Data structure: { project: { entries: [{date, totalTests, passCount, failCount, executionTime, passRate}] } }
const STORAGE_KEY = 'automationMetrics';
const BASELINE_STORAGE_KEY = 'automationBaseline';

// Default baseline total test cases for each project
const DEFAULT_BASELINE_TEST_COUNTS = {
    'REIM': 200,
    'RMS': 80,
    'ReSA': 50,
    'RPM': 40
};

// Get baseline counts from storage or use defaults
function getBaselineCounts() {
    const stored = localStorage.getItem(BASELINE_STORAGE_KEY);
    return stored ? JSON.parse(stored) : { ...DEFAULT_BASELINE_TEST_COUNTS };
}

// Save baseline counts to storage
function saveBaselineCounts(baseline) {
    localStorage.setItem(BASELINE_STORAGE_KEY, JSON.stringify(baseline));
}

// Get baseline count for a project
function getBaselineCount(project) {
    const baseline = getBaselineCounts();
    return baseline[project] || DEFAULT_BASELINE_TEST_COUNTS[project] || 0;
}

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    // Set today's date as default
    document.getElementById('executionDate').valueAsDate = new Date();
    
    // Load baseline values into inputs
    loadBaselineInputs();
    
    // Load and display data
    loadDashboard();
    loadAllEntries();
    
    // Setup form handler
    document.getElementById('metricsForm').addEventListener('submit', handleFormSubmit);
    document.getElementById('cancelEditBtn').addEventListener('click', cancelEdit);
    document.getElementById('metricsForm').addEventListener('reset', function() {
        cancelEdit();
    });
    
    // Setup data management buttons
    document.getElementById('exportBtn').addEventListener('click', exportData);
    document.getElementById('exportCsvBtn').addEventListener('click', exportDataAsCsv);
    document.getElementById('importFile').addEventListener('change', importData);
    document.getElementById('clearDataBtn').addEventListener('click', clearAllData);
    
    // Setup validation for form inputs
    setupFormValidation();
}

function loadBaselineInputs() {
    const baseline = getBaselineCounts();
    Object.keys(baseline).forEach(project => {
        const input = document.querySelector(`.baseline-input[data-project="${project}"]`);
        if (input) {
            input.value = baseline[project];
        }
    });
}

// Track if failCount was manually edited (to prevent auto-override)
let failCountManuallyEdited = false;

function setupFormValidation() {
    const totalTests = document.getElementById('totalTests');
    const passCount = document.getElementById('passCount');
    const failCount = document.getElementById('failCount');
    
    // Auto-calculate failCount when passCount is entered
    passCount.addEventListener('input', function() {
        const total = parseInt(totalTests.value) || 0;
        const pass = parseInt(passCount.value) || 0;
        
        if (total > 0 && pass >= 0 && !failCountManuallyEdited) {
            const calculatedFail = total - pass;
            if (calculatedFail >= 0) {
                failCount.value = calculatedFail;
            }
        }
        
        // Validate
        const fail = parseInt(failCount.value) || 0;
        if (pass + fail > total && total > 0) {
            totalTests.setCustomValidity('Total test cases must be at least equal to pass + fail count');
        } else {
            totalTests.setCustomValidity('');
        }
    });
    
    // Auto-calculate failCount when totalTests changes (if passCount is already set)
    totalTests.addEventListener('input', function() {
        const total = parseInt(totalTests.value) || 0;
        const pass = parseInt(passCount.value) || 0;
        
        if (total > 0 && pass >= 0 && !failCountManuallyEdited) {
            const calculatedFail = total - pass;
            if (calculatedFail >= 0) {
                failCount.value = calculatedFail;
            }
        }
        
        // Validate
        const fail = parseInt(failCount.value) || 0;
        if (pass + fail > total && total > 0) {
            totalTests.setCustomValidity('Total test cases must be at least equal to pass + fail count');
        } else {
            totalTests.setCustomValidity('');
        }
    });
    
    // Track manual edits to failCount
    failCount.addEventListener('input', function() {
        failCountManuallyEdited = true;
        
        // Validate
        const total = parseInt(totalTests.value) || 0;
        const pass = parseInt(passCount.value) || 0;
        const fail = parseInt(failCount.value) || 0;
        
        if (pass + fail > total && total > 0) {
            totalTests.setCustomValidity('Total test cases must be at least equal to pass + fail count');
        } else {
            totalTests.setCustomValidity('');
        }
    });
    
    // Reset manual edit flag when form is reset
    document.getElementById('metricsForm').addEventListener('reset', function() {
        failCountManuallyEdited = false;
    });
}

function handleFormSubmit(e) {
    e.preventDefault();
    
    const isEditMode = document.getElementById('editMode').value === 'true';
    const project = document.getElementById('projectSelect').value;
    const totalTests = parseInt(document.getElementById('totalTests').value);
    const passCount = parseInt(document.getElementById('passCount').value);
    const failCount = parseInt(document.getElementById('failCount').value);
    const manualExecutionTime = parseFloat(document.getElementById('manualExecutionTime').value);
    const automationExecutionTime = parseFloat(document.getElementById('executionTime').value);
    const executionDate = document.getElementById('executionDate').value;
    
    // Validate pass + fail <= total
    if (passCount + failCount > totalTests) {
        alert('Error: Pass count + Fail count cannot exceed Total test cases');
        return;
    }
    
    // Validate manual time >= automation time
    if (manualExecutionTime < automationExecutionTime) {
        alert('Error: Manual execution time should be greater than or equal to automation execution time');
        return;
    }
    
    // Calculate pass rate
    const passRate = totalTests > 0 ? ((passCount / totalTests) * 100).toFixed(2) : 0;
    
    // Calculate saved time and percentage
    const savedTime = manualExecutionTime - automationExecutionTime;
    const savedPercentage = manualExecutionTime > 0 ? ((savedTime / manualExecutionTime) * 100).toFixed(2) : 0;
    
    // Create entry
    const entry = {
        date: executionDate,
        totalTests: totalTests,
        passCount: passCount,
        failCount: failCount,
        manualExecutionTime: manualExecutionTime,
        executionTime: automationExecutionTime,
        savedTime: savedTime,
        savedPercentage: parseFloat(savedPercentage),
        passRate: parseFloat(passRate),
        timestamp: isEditMode ? document.getElementById('editEntryIndex').value : new Date().toISOString()
    };
    
    if (isEditMode) {
        // Update existing entry
        const editProject = document.getElementById('editProject').value;
        const editTimestamp = document.getElementById('editEntryIndex').value;
        updateEntry(editProject, editTimestamp, entry);
        showNotification('Metrics updated successfully!', 'success');
    } else {
        // Save new entry
        saveEntry(project, entry);
        showNotification('Metrics added successfully!', 'success');
    }
    
    // Reload dashboard and entries
    loadDashboard();
    loadAllEntries();
    
    // Reset form
    cancelEdit();
    document.getElementById('metricsForm').reset();
    document.getElementById('executionDate').valueAsDate = new Date();
}

function saveEntry(project, entry) {
    let data = getStoredData();
    
    if (!data[project]) {
        data[project] = { entries: [] };
    }
    
    data[project].entries.push(entry);
    
    // Sort entries by date
    data[project].entries.sort((a, b) => new Date(a.date) - new Date(b.date));
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function getStoredData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : {};
}

function getLatestEntry(project) {
    const data = getStoredData();
    if (!data[project] || !data[project].entries || data[project].entries.length === 0) {
        return null;
    }
    
    const entries = data[project].entries;
    return entries[entries.length - 1];
}

function loadDashboard() {
    const projects = ['REIM', 'RMS', 'ReSA', 'RPM'];
    const dashboardGrid = document.getElementById('dashboardGrid');
    
    dashboardGrid.innerHTML = '';
    
    projects.forEach(project => {
        const card = createProjectCard(project);
        dashboardGrid.appendChild(card);
    });
    
    // Update charts
    updateCharts();
}

function createProjectCard(project) {
    const card = document.createElement('div');
    card.className = 'project-card';
    
    const latest = getLatestEntry(project);
    const baselineCount = getBaselineCount(project);
    
    if (!latest) {
        card.innerHTML = `
            <h3>${project}</h3>
            <div class="metric-item">
                <span class="metric-label">Total Test Cases:</span>
                <span class="metric-value neutral">${baselineCount}</span>
            </div>
            <p style="color: #999; text-align: center; padding: 20px; margin-top: 15px;">No execution data available</p>
        `;
        return card;
    }
    
    const passRateClass = latest.passRate >= 80 ? 'pass' : latest.passRate >= 50 ? 'neutral' : 'fail';
    const savedTimeHours = latest.savedTime ? (latest.savedTime / 60).toFixed(2) : 0;
    const savedPercentage = latest.savedPercentage || 0;
    
    card.innerHTML = `
        <h3>${project}</h3>
        <div class="metric-item">
            <span class="metric-label">Total Test Cases:</span>
            <span class="metric-value neutral">${latest.totalTests}</span>
        </div>
        <div class="metric-item">
            <span class="metric-label">Passed:</span>
            <span class="metric-value pass">${latest.passCount}</span>
        </div>
        <div class="metric-item">
            <span class="metric-label">Failed:</span>
            <span class="metric-value fail">${latest.failCount}</span>
        </div>
        <div class="metric-item">
            <span class="metric-label">Automation Time:</span>
            <span class="metric-value neutral">${latest.executionTime} min</span>
        </div>
        ${latest.manualExecutionTime ? `
        <div class="metric-item">
            <span class="metric-label">Manual Time:</span>
            <span class="metric-value neutral">${latest.manualExecutionTime} min</span>
        </div>
        <div class="metric-item" style="background: #e8f5e9; padding: 8px; border-radius: 6px; margin-top: 8px;">
            <span class="metric-label"><strong>Time Saved:</strong></span>
            <span class="metric-value pass"><strong>${savedTimeHours} hrs (${savedPercentage}%)</strong></span>
        </div>
        ` : ''}
        <div class="pass-rate">
            <div class="metric-item">
                <span class="metric-label">Pass Rate:</span>
                <span class="metric-value ${passRateClass}">${latest.passRate}%</span>
            </div>
        </div>
        <div class="last-execution">
            <strong>Last Execution:</strong> ${formatDate(latest.date)}
        </div>
    `;
    
    return card;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
    });
}

function updateCharts() {
    const data = getStoredData();
    const projects = ['REIM', 'RMS', 'ReSA', 'RPM'];
    
    // Prepare data for charts
    const allDates = new Set();
    projects.forEach(project => {
        if (data[project] && data[project].entries) {
            data[project].entries.forEach(entry => {
                allDates.add(entry.date);
            });
        }
    });
    
    const sortedDates = Array.from(allDates).sort();
    
    // Total All Apps Chart
    updateTotalAllAppsChart(data, projects, sortedDates);
    
    // Pass/Fail Chart (All Apps)
    updatePassFailChart(data, projects, sortedDates);
    
    // Individual App Charts
    updateIndividualAppChart('REIM', data, sortedDates);
    updateIndividualAppChart('RMS', data, sortedDates);
    updateIndividualAppChart('ReSA', data, sortedDates);
    updateIndividualAppChart('RPM', data, sortedDates);
    
    // Saved Time Charts - All Apps
    updateSavedTimeAllChart(data, projects, sortedDates);
    updateSavedPercentageAllChart(data, projects, sortedDates);
    
    // Saved Time Charts - Individual Apps
    updateSavedTimeAppChart('REIM', data, sortedDates);
    updateSavedTimeAppChart('RMS', data, sortedDates);
    updateSavedTimeAppChart('ReSA', data, sortedDates);
    updateSavedTimeAppChart('RPM', data, sortedDates);
    
    // Pass Rate Chart
    updatePassRateChart(data, projects, sortedDates);
    
    // Execution Time Chart
    updateExecutionTimeChart(data, projects, sortedDates);
}

// Total All Apps Chart - Aggregated
function updateTotalAllAppsChart(data, projects, dates) {
    const ctx = document.getElementById('totalAllAppsChart');
    if (!ctx) return;
    
    if (window.totalAllAppsChartInstance) {
        window.totalAllAppsChartInstance.destroy();
    }
    
    // Aggregate total test cases across all projects for each date
    const totalValues = dates.map(date => {
        let total = 0;
        projects.forEach(project => {
            const entry = getEntryByDate(data[project], date);
            if (entry) {
                total += entry.totalTests || 0;
            }
        });
        return total > 0 ? total : null;
    });
    
    window.totalAllAppsChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates.map(d => formatDate(d)),
            datasets: [{
                label: 'Total Test Cases (All Apps)',
                data: totalValues,
                borderColor: '#667eea',
                backgroundColor: '#667eea40',
                tension: 0.4,
                fill: true,
                pointRadius: 5,
                pointHoverRadius: 7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'top',
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Total Test Cases'
                    },
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

// Individual App Chart - Shows Total, Pass, Fail as bars
function updateIndividualAppChart(project, data, dates) {
    const chartId = project.toLowerCase() + 'Chart';
    const ctx = document.getElementById(chartId);
    if (!ctx) return;
    
    const instanceKey = project.toLowerCase() + 'ChartInstance';
    if (window[instanceKey]) {
        window[instanceKey].destroy();
    }
    
    const totalValues = [];
    const passValues = [];
    const failValues = [];
    
    dates.forEach(date => {
        const entry = getEntryByDate(data[project], date);
        if (entry) {
            totalValues.push(entry.totalTests || 0);
            passValues.push(entry.passCount || 0);
            failValues.push(entry.failCount || 0);
        } else {
            totalValues.push(null);
            passValues.push(null);
            failValues.push(null);
        }
    });
    
    const datasets = [
        {
            label: 'Total',
            data: totalValues,
            backgroundColor: '#667eea',
            borderColor: '#5568d3',
            borderWidth: 1
        },
        {
            label: 'Passed',
            data: passValues,
            backgroundColor: '#28a745',
            borderColor: '#218838',
            borderWidth: 1
        },
        {
            label: 'Failed',
            data: failValues,
            backgroundColor: '#dc3545',
            borderColor: '#c82333',
            borderWidth: 1
        }
    ];
    
    window[instanceKey] = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: dates.map(d => formatDate(d)),
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'top',
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    callbacks: {
                        afterLabel: function(context) {
                            const datasetIndex = context.datasetIndex;
                            const dataIndex = context.dataIndex;
                            const total = totalValues[dataIndex];
                            const pass = passValues[dataIndex];
                            const fail = failValues[dataIndex];
                            
                            if (datasetIndex === 0 && total !== null) {
                                return `Passed: ${pass || 0} | Failed: ${fail || 0}`;
                            } else if (datasetIndex === 1 && total !== null) {
                                const percentage = total > 0 ? ((pass / total) * 100).toFixed(1) : 0;
                                return `${percentage}% of total`;
                            } else if (datasetIndex === 2 && total !== null) {
                                const percentage = total > 0 ? ((fail / total) * 100).toFixed(1) : 0;
                                return `${percentage}% of total`;
                            }
                            return '';
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Number of Test Cases'
                    },
                    ticks: {
                        stepSize: 1
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: 'Date'
                    }
                }
            },
            interaction: {
                mode: 'index',
                intersect: false
            }
        }
    });
}

function updatePassRateChart(data, projects, dates) {
    const ctx = document.getElementById('passRateChart');
    if (!ctx) return;
    
    if (window.passRateChartInstance) {
        window.passRateChartInstance.destroy();
    }
    
    const datasets = projects.map((project, index) => {
        const values = dates.map(date => {
            const entry = getEntryByDate(data[project], date);
            return entry ? entry.passRate : null;
        });
        
        const colors = ['#667eea', '#764ba2', '#f093fb', '#4facfe'];
        return {
            label: project,
            data: values,
            borderColor: colors[index % colors.length],
            backgroundColor: colors[index % colors.length] + '20',
            tension: 0.4,
            fill: false
        };
    });
    
    window.passRateChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates.map(d => formatDate(d)),
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'top',
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    title: {
                        display: true,
                        text: 'Pass Rate (%)'
                    }
                }
            }
        }
    });
}

function updateExecutionTimeChart(data, projects, dates) {
    const ctx = document.getElementById('executionTimeChart');
    if (!ctx) return;
    
    if (window.executionTimeChartInstance) {
        window.executionTimeChartInstance.destroy();
    }
    
    const datasets = projects.map((project, index) => {
        const values = dates.map(date => {
            const entry = getEntryByDate(data[project], date);
            return entry ? entry.executionTime : null;
        });
        
        const colors = ['#667eea', '#764ba2', '#f093fb', '#4facfe'];
        return {
            label: project,
            data: values,
            borderColor: colors[index % colors.length],
            backgroundColor: colors[index % colors.length] + '20',
            tension: 0.4,
            fill: false
        };
    });
    
    window.executionTimeChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates.map(d => formatDate(d)),
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'top',
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Execution Time (minutes)'
                    }
                }
            }
        }
    });
}

function updatePassFailChart(data, projects, dates) {
    const ctx = document.getElementById('passFailChart');
    if (!ctx) return;
    
    if (window.passFailChartInstance) {
        window.passFailChartInstance.destroy();
    }
    
    // Aggregate data across all projects for each date
    const totalValues = [];
    const passValues = [];
    const failValues = [];
    
    dates.forEach(date => {
        let total = 0;
        let pass = 0;
        let fail = 0;
        
        projects.forEach(project => {
            const entry = getEntryByDate(data[project], date);
            if (entry) {
                total += entry.totalTests || 0;
                pass += entry.passCount || 0;
                fail += entry.failCount || 0;
            }
        });
        
        totalValues.push(total > 0 ? total : null);
        passValues.push(pass > 0 ? pass : null);
        failValues.push(fail > 0 ? fail : null);
    });
    
    const datasets = [
        {
            label: 'Total Test Cases',
            data: totalValues,
            backgroundColor: '#667eea',
            borderColor: '#5568d3',
            borderWidth: 1
        },
        {
            label: 'Passed',
            data: passValues,
            backgroundColor: '#28a745',
            borderColor: '#218838',
            borderWidth: 1
        },
        {
            label: 'Failed',
            data: failValues,
            backgroundColor: '#dc3545',
            borderColor: '#c82333',
            borderWidth: 1
        }
    ];
    
    window.passFailChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: dates.map(d => formatDate(d)),
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'top',
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    callbacks: {
                        afterLabel: function(context) {
                            const datasetIndex = context.datasetIndex;
                            const dataIndex = context.dataIndex;
                            const total = totalValues[dataIndex];
                            const pass = passValues[dataIndex];
                            const fail = failValues[dataIndex];
                            
                            if (datasetIndex === 0 && total !== null) {
                                // For Total, show breakdown
                                return `Passed: ${pass || 0} | Failed: ${fail || 0}`;
                            } else if (datasetIndex === 1 && total !== null) {
                                // For Pass, show percentage
                                const percentage = total > 0 ? ((pass / total) * 100).toFixed(1) : 0;
                                return `${percentage}% of total`;
                            } else if (datasetIndex === 2 && total !== null) {
                                // For Fail, show percentage
                                const percentage = total > 0 ? ((fail / total) * 100).toFixed(1) : 0;
                                return `${percentage}% of total`;
                            }
                            return '';
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Number of Test Cases'
                    },
                    ticks: {
                        stepSize: 1
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: 'Date'
                    }
                }
            },
            interaction: {
                mode: 'index',
                intersect: false
            }
        }
    });
}

function getEntryByDate(projectData, date) {
    if (!projectData || !projectData.entries) return null;
    return projectData.entries.find(entry => entry.date === date) || null;
}

// Saved Time Charts - All Apps
function updateSavedTimeAllChart(data, projects, dates) {
    const ctx = document.getElementById('savedTimeAllChart');
    if (!ctx) return;
    
    if (window.savedTimeAllChartInstance) {
        window.savedTimeAllChartInstance.destroy();
    }
    
    const savedTimeHours = dates.map(date => {
        let totalSaved = 0;
        projects.forEach(project => {
            const entry = getEntryByDate(data[project], date);
            if (entry && entry.savedTime) {
                totalSaved += entry.savedTime;
            }
        });
        return totalSaved > 0 ? parseFloat((totalSaved / 60).toFixed(2)) : null;
    });
    
    window.savedTimeAllChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: dates.map(d => formatDate(d)),
            datasets: [{
                label: 'Time Saved (Hours)',
                data: savedTimeHours,
                backgroundColor: '#28a745',
                borderColor: '#218838',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'top',
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Hours Saved'
                    }
                }
            }
        }
    });
}

function updateSavedPercentageAllChart(data, projects, dates) {
    const ctx = document.getElementById('savedPercentageAllChart');
    if (!ctx) return;
    
    if (window.savedPercentageAllChartInstance) {
        window.savedPercentageAllChartInstance.destroy();
    }
    
    const savedPercentages = dates.map(date => {
        let totalManual = 0;
        let totalSaved = 0;
        projects.forEach(project => {
            const entry = getEntryByDate(data[project], date);
            if (entry && entry.manualExecutionTime && entry.savedTime) {
                totalManual += entry.manualExecutionTime;
                totalSaved += entry.savedTime;
            }
        });
        return totalManual > 0 ? parseFloat(((totalSaved / totalManual) * 100).toFixed(2)) : null;
    });
    
    window.savedPercentageAllChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: dates.map(d => formatDate(d)),
            datasets: [{
                label: 'Time Saved Percentage (%)',
                data: savedPercentages,
                backgroundColor: '#17a2b8',
                borderColor: '#138496',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'top',
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    title: {
                        display: true,
                        text: 'Percentage Saved (%)'
                    }
                }
            }
        }
    });
}

// Saved Time Charts - Individual Apps
function updateSavedTimeAppChart(project, data, dates) {
    const chartId = project.toLowerCase() + 'SavedChart';
    const ctx = document.getElementById(chartId);
    if (!ctx) return;
    
    const instanceKey = project.toLowerCase() + 'SavedChartInstance';
    if (window[instanceKey]) {
        window[instanceKey].destroy();
    }
    
    const savedTimeHours = [];
    const savedPercentages = [];
    
    dates.forEach(date => {
        const entry = getEntryByDate(data[project], date);
        if (entry && entry.savedTime) {
            savedTimeHours.push(parseFloat((entry.savedTime / 60).toFixed(2)));
            savedPercentages.push(entry.savedPercentage || 0);
        } else {
            savedTimeHours.push(null);
            savedPercentages.push(null);
        }
    });
    
    window[instanceKey] = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: dates.map(d => formatDate(d)),
            datasets: [
                {
                    label: 'Time Saved (Hours)',
                    data: savedTimeHours,
                    backgroundColor: '#28a745',
                    borderColor: '#218838',
                    borderWidth: 1,
                    yAxisID: 'y'
                },
                {
                    label: 'Time Saved (%)',
                    data: savedPercentages,
                    backgroundColor: '#17a2b8',
                    borderColor: '#138496',
                    borderWidth: 1,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'top',
                },
                tooltip: {
                    mode: 'index',
                    intersect: false
                }
            },
            scales: {
                y: {
                    type: 'linear',
                    position: 'left',
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Hours Saved'
                    }
                },
                y1: {
                    type: 'linear',
                    position: 'right',
                    beginAtZero: true,
                    max: 100,
                    title: {
                        display: true,
                        text: 'Percentage Saved (%)'
                    },
                    grid: {
                        drawOnChartArea: false
                    }
                }
            }
        }
    });
}

function exportData() {
    const data = getStoredData();
    const dataStr = JSON.stringify(data, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `automation-metrics-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showNotification('Data exported successfully!', 'success');
}

function exportDataAsCsv() {
    const data = getStoredData();
    const projects = ['REIM', 'RMS', 'ReSA', 'RPM'];
    
    let csv = 'Project,Date,Total Tests,Pass Count,Fail Count,Execution Time (min),Pass Rate (%)\n';
    
    projects.forEach(project => {
        if (data[project] && data[project].entries) {
            data[project].entries.forEach(entry => {
                csv += `${project},${entry.date},${entry.totalTests},${entry.passCount},${entry.failCount},${entry.executionTime},${entry.passRate}\n`;
            });
        }
    });
    
    const dataBlob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `automation-metrics-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showNotification('Data exported as CSV successfully!', 'success');
}

function importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(event) {
        try {
            const importedData = JSON.parse(event.target.result);
            
            // Validate data structure
            if (typeof importedData !== 'object') {
                throw new Error('Invalid data format');
            }
            
            // Merge with existing data (or replace)
            const existingData = getStoredData();
            const mergedData = { ...existingData, ...importedData };
            
            localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedData));
            loadDashboard();
            loadAllEntries();
            updateCharts();
            showNotification('Data imported successfully!', 'success');
        } catch (error) {
            showNotification('Error importing data: ' + error.message, 'error');
        }
    };
    reader.readAsText(file);
    
    // Reset file input
    e.target.value = '';
}

function clearAllData() {
    if (confirm('Are you sure you want to clear all data? This action cannot be undone.')) {
        localStorage.removeItem(STORAGE_KEY);
        loadDashboard();
        loadAllEntries();
        showNotification('All data cleared!', 'success');
    }
}

// CRUD Operations

// Update baseline test case count
function updateBaseline(project) {
    const input = document.querySelector(`.baseline-input[data-project="${project}"]`);
    const newValue = parseInt(input.value);
    
    if (isNaN(newValue) || newValue < 0) {
        showNotification('Please enter a valid number', 'error');
        return;
    }
    
    const baseline = getBaselineCounts();
    baseline[project] = newValue;
    saveBaselineCounts(baseline);
    
    loadDashboard();
    showNotification(`Baseline for ${project} updated to ${newValue}`, 'success');
}

// Update existing entry
function updateEntry(project, timestamp, updatedEntry) {
    let data = getStoredData();
    
    if (!data[project] || !data[project].entries) {
        showNotification('Entry not found', 'error');
        return;
    }
    
    // Find entry by timestamp
    const entries = data[project].entries;
    const entryIndex = entries.findIndex(e => e.timestamp === timestamp);
    
    if (entryIndex === -1) {
        showNotification('Entry not found', 'error');
        return;
    }
    
    data[project].entries[entryIndex] = updatedEntry;
    
    // Sort entries by date
    data[project].entries.sort((a, b) => new Date(a.date) - new Date(b.date));
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    
    // Reload dashboard and charts
    loadDashboard();
    loadAllEntries();
    updateCharts();
}

// Delete entry
function deleteEntry(project, timestamp) {
    if (!confirm('Are you sure you want to delete this entry?')) {
        return;
    }
    
    let data = getStoredData();
    
    if (!data[project] || !data[project].entries) {
        return;
    }
    
    data[project].entries = data[project].entries.filter(e => e.timestamp !== timestamp);
    
    if (data[project].entries.length === 0) {
        delete data[project];
    } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
    
    loadDashboard();
    loadAllEntries();
    updateCharts();
    showNotification('Entry deleted successfully!', 'success');
}

// Edit entry - populate form
function editEntry(project, timestamp) {
    const data = getStoredData();
    if (!data[project] || !data[project].entries) {
        return;
    }
    
    const entry = data[project].entries.find(e => e.timestamp === timestamp);
    if (!entry) {
        return;
    }
    
    // Populate form
    document.getElementById('editMode').value = 'true';
    document.getElementById('editProject').value = project;
    document.getElementById('editEntryIndex').value = timestamp;
    document.getElementById('projectSelect').value = project;
    document.getElementById('totalTests').value = entry.totalTests;
    document.getElementById('passCount').value = entry.passCount;
    document.getElementById('failCount').value = entry.failCount;
    document.getElementById('manualExecutionTime').value = entry.manualExecutionTime || '';
    document.getElementById('executionTime').value = entry.executionTime;
    document.getElementById('executionDate').value = entry.date;
    
    // Update UI
    document.getElementById('formTitle').textContent = 'Edit Metrics';
    document.getElementById('submitBtn').textContent = 'Update Metrics';
    document.getElementById('cancelEditBtn').style.display = 'inline-block';
    document.getElementById('projectSelect').disabled = true;
    
    // Reset manual edit flag so auto-calculation works
    failCountManuallyEdited = false;
    
    // Scroll to form
    document.querySelector('.input-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Cancel edit mode
function cancelEdit() {
    document.getElementById('editMode').value = 'false';
    document.getElementById('editProject').value = '';
    document.getElementById('editEntryIndex').value = '';
    document.getElementById('formTitle').textContent = 'Add New Metrics';
    document.getElementById('submitBtn').textContent = 'Add Metrics';
    document.getElementById('cancelEditBtn').style.display = 'none';
    document.getElementById('projectSelect').disabled = false;
    failCountManuallyEdited = false; // Reset manual edit flag
}

// Load all entries for display
function loadAllEntries() {
    const data = getStoredData();
    const projects = ['REIM', 'RMS', 'ReSA', 'RPM'];
    const container = document.getElementById('entriesContainer');
    
    if (!container) return;
    
    container.innerHTML = '';
    
    let hasEntries = false;
    
    projects.forEach(project => {
        if (data[project] && data[project].entries && data[project].entries.length > 0) {
            hasEntries = true;
            const projectSection = document.createElement('div');
            projectSection.className = 'project-entries';
            
            const projectHeader = document.createElement('h3');
            projectHeader.textContent = project;
            projectHeader.className = 'project-entries-header';
            projectSection.appendChild(projectHeader);
            
            const entriesList = document.createElement('div');
            entriesList.className = 'entries-list';
            
            // Sort entries by date (newest first)
            const sortedEntries = [...data[project].entries].sort((a, b) => new Date(b.date) - new Date(a.date));
            
            sortedEntries.forEach(entry => {
                const entryCard = document.createElement('div');
                entryCard.className = 'entry-card';
                
                const passRateClass = entry.passRate >= 80 ? 'pass' : entry.passRate >= 50 ? 'neutral' : 'fail';
                
                entryCard.innerHTML = `
                    <div class="entry-date">${formatDate(entry.date)}</div>
                    <div class="entry-metrics">
                        <div class="entry-metric"><span class="label">Total:</span> <span class="value">${entry.totalTests}</span></div>
                        <div class="entry-metric"><span class="label">Pass:</span> <span class="value pass">${entry.passCount}</span></div>
                        <div class="entry-metric"><span class="label">Fail:</span> <span class="value fail">${entry.failCount}</span></div>
                        <div class="entry-metric"><span class="label">Auto Time:</span> <span class="value">${entry.executionTime} min</span></div>
                        ${entry.manualExecutionTime ? `
                        <div class="entry-metric"><span class="label">Manual Time:</span> <span class="value">${entry.manualExecutionTime} min</span></div>
                        <div class="entry-metric" style="background: #e8f5e9; padding: 6px; border-radius: 4px; margin-top: 4px;">
                            <span class="label"><strong>Time Saved:</strong></span> 
                            <span class="value pass"><strong>${((entry.savedTime || 0) / 60).toFixed(2)} hrs (${entry.savedPercentage || 0}%)</strong></span>
                        </div>
                        ` : ''}
                        <div class="entry-metric"><span class="label">Pass Rate:</span> <span class="value ${passRateClass}">${entry.passRate}%</span></div>
                    </div>
                    <div class="entry-actions">
                        <button class="btn btn-small btn-primary" onclick="editEntry('${project}', '${entry.timestamp}')">Edit</button>
                        <button class="btn btn-small btn-danger" onclick="deleteEntry('${project}', '${entry.timestamp}')">Delete</button>
                    </div>
                `;
                
                entriesList.appendChild(entryCard);
            });
            
            projectSection.appendChild(entriesList);
            container.appendChild(projectSection);
        }
    });
    
    if (!hasEntries) {
        container.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">No execution entries yet. Add your first entry using the form above.</p>';
    }
}

function showNotification(message, type) {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        background: ${type === 'success' ? '#28a745' : '#dc3545'};
        color: white;
        border-radius: 8px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        z-index: 1000;
        animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

