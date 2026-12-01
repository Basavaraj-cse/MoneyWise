"use strict";

const transactions = [];
let isDemoMode = false;

const $ = (id) => document.getElementById(id);

const money = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(amount);

function today() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function saveTransactions() {
  localStorage.setItem("finsight.transactions", JSON.stringify(transactions));
}

function loadTransactions() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("finsight.transactions") || "[]"
    );

    if (Array.isArray(saved)) {
      transactions.push(
        ...saved.filter(item =>
          item &&
          typeof item.description === "string" &&
          Number.isFinite(Number(item.amount)) &&
          Number(item.amount) > 0 &&
          ["income", "expense"].includes(item.type)
        )
      );
    }
  } catch {
    console.warn("Saved transactions could not be loaded.");
  }
}

function calculateTotals() {
  const income = transactions
    .filter(t => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const expenses = transactions
    .filter(t => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  return {
    income,
    expenses,
    balance: income - expenses,
    savingsRate: income > 0
      ? Math.max(0, ((income - expenses) / income) * 100)
      : 0
  };
}

function renderDashboard() {
  const totals = calculateTotals();

  $("balance").textContent = money(totals.balance);
  $("totalIncome").textContent = money(totals.income);
  $("expenses").textContent = money(totals.expenses);
  const savingsElement = $("savings");
const savingsNote = savingsElement.nextElementSibling;

if (transactions.length < 5) {
  savingsElement.style.display = "none";
  savingsNote.textContent = "Not enough data yet";
} else {
  savingsElement.style.display = "";
  savingsElement.textContent = totals.savingsRate.toFixed(1) + "%";
  savingsNote.textContent = "Based on recorded income";
}
  updateIncomeSummary();

  renderTransactions();
  renderInsights();
  renderHealthScore();
  renderChart();
  updateBudgetDashboard();
}
function updateIncomeSummary() {
  const today = new Date();

  const monthlyTransactions = transactions.filter(transaction => {
    const date = new Date(transaction.date + "T00:00:00");

    return (
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    );
  });

  const transactionIncome = monthlyTransactions
    .filter(t => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const monthlyExpenses = monthlyTransactions
    .filter(t => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const savedSettings = JSON.parse(
    localStorage.getItem("moneywise.income") || "{}"
  );
  $("monthlySalary").value = savedSettings.salary || "";
$("otherIncome").value = savedSettings.otherIncome || "";
$("payFrequency").value = savedSettings.frequency || "monthly";
$("nextPayday").value = savedSettings.nextPayday || "";

  let salary = Number(savedSettings.salary) || 0;
  const otherIncome = Number(savedSettings.otherIncome) || 0;

  if (savedSettings.frequency === "weekly") {
    salary = salary * 52 / 12;
  } else if (savedSettings.frequency === "daily") {
    salary = salary * 30;
  }

  const totalIncome = salary + otherIncome + transactionIncome;
  const estimatedSavings = totalIncome - monthlyExpenses;

  $("incomeTotal").textContent = money(totalIncome);
$("incomeExpenses").textContent = money(monthlyExpenses);
$("estimatedSavings").textContent = money(estimatedSavings);
}
function renderTransactions() {
  const rows = $("transactionRows");

  if (!transactions.length) {
    rows.innerHTML =
      '<tr><td colspan="5" class="empty">No transactions yet. Add your first transaction.</td></tr>';
    return;
  }

  const sorted = [...transactions].sort(
    (a, b) => b.date.localeCompare(a.date)
  );

  rows.innerHTML = sorted.slice(0, 10).map(t => {
    const amount = Number(t.amount);
    const safeDescription = escapeHTML(t.description);
    const safeCategory = escapeHTML(t.category);

    return `
      <tr>
        <td>${safeDescription}</td>
        <td>${safeCategory}</td>
        <td>${escapeHTML(t.date)}</td>
        <td>${t.type === "income" ? "Income" : "Expense"}</td>
        <td class="${t.type}">${t.type === "income" ? "+" : "−"}${money(amount)}</td>
        <td>
  <button class="edit-transaction" data-id="${t.id}">Edit</button>
  <button class="delete-transaction" data-id="${t.id}">Delete</button>
</td>
      </tr>
    `;
  }).join("");
}
let editingTransactionId = null;
let pendingDeleteTransactionId = null;
// EDIT AND DELETE TRANSACTIONS
$("transactionRows").addEventListener("click", async (event) => {
  const editButton = event.target.closest(".edit-transaction");
  const deleteButton = event.target.closest(".delete-transaction");

  if (!editButton && !deleteButton) return;

  const button = editButton || deleteButton;
  const id = button.dataset.id;

  const transaction = transactions.find(t => t.id === id);
  if (!transaction) return;

  const { data: { user }, error: userError } =
    await supabaseClient.auth.getUser();

  if (userError || !user) {
    alert("Please log in again.");
    return;
  }

  
if (editButton) {
  const modal = document.getElementById("editTransactionModal");
  editingTransactionId = id;
  document.getElementById("editDescription").value =
    transaction.description || "";

  document.getElementById("editAmount").value =
    Math.abs(Number(transaction.amount));

  document.getElementById("editType").value =
    transaction.type;

  document.getElementById("editCategory").value =
    transaction.category || "Other";

  document.getElementById("editDate").value =
    transaction.date || "";

  modal.hidden = false;
  return;
}


  if (deleteButton) {
    pendingDeleteTransactionId = id;

document.getElementById("deleteTransactionName").textContent =
  transaction.description || "Transaction";

document.getElementById("deleteTransactionAmount").textContent =
  "₹" + Math.abs(Number(transaction.amount)).toLocaleString("en-IN");

document.getElementById("deleteTransactionModal").hidden = false;
return;

    const { error } = await supabaseClient
      .from("expenses")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      alert("Delete failed: " + error.message);
      return;
    }

    const index = transactions.findIndex(t => t.id === id);
    if (index !== -1) transactions.splice(index, 1);

    saveTransactions();
    renderDashboard();
    alert("Transaction deleted.");
  }
});


document.getElementById("editTransactionForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const transaction = transactions.find(
    t => t.id === editingTransactionId
  );

  if (!transaction) return;

  const description = document.getElementById("editDescription").value.trim();
  const amount = Number(document.getElementById("editAmount").value);
  const type = document.getElementById("editType").value;
  const category = document.getElementById("editCategory").value;
  const date = document.getElementById("editDate").value;

  if (!description || !Number.isFinite(amount) || amount <= 0 || !date) {
    alert("Please enter valid transaction details.");
    return;
  }

  if (!isDemoMode) {
    const { data: { user }, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError || !user) {
      alert("Please log in again.");
      return;
    }

    const { error } = await supabaseClient
      .from("expenses")
      .update({
        description,
        amount,
        type,
        category,
        transaction_date: date
      })
      .eq("id", editingTransactionId)
      .eq("user_id", user.id);

    if (error) {
      alert("Update failed: " + error.message);
      return;
    }
  }

  Object.assign(transaction, {
    description,
    amount,
    type,
    category,
    date
  });

  saveTransactions();
  renderDashboard();
  updateBudgetDashboard();

  document.getElementById("editTransactionModal").hidden = true;
  editingTransactionId = null;
});

document.getElementById("cancelEditTransaction").addEventListener("click", () => {
  document.getElementById("editTransactionModal").hidden = true;
  editingTransactionId = null;
});

// MONEYWISE DELETE POPUP BUTTONS

document.getElementById("cancelDeleteTransaction").addEventListener("click", () => {
  document.getElementById("deleteTransactionModal").hidden = true;
  pendingDeleteTransactionId = null;
});

document.getElementById("confirmDeleteTransaction").addEventListener("click", async () => {
  const id = pendingDeleteTransactionId;
  if (id === null) return;

  if (!isDemoMode) {
    const { data: { user }, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError || !user) {
      alert("Please log in again.");
      return;
    }

    const { error } = await supabaseClient
      .from("expenses")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      alert("Delete failed: " + error.message);
      return;
    }
  }

  const index = transactions.findIndex(
    t => String(t.id) === String(id)
  );

  if (index !== -1) transactions.splice(index, 1);

  saveTransactions();
  renderDashboard();
  updateBudgetDashboard();

  document.getElementById("deleteTransactionModal").hidden = true;
  pendingDeleteTransactionId = null;
});


function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function renderInsights() {
  const totals = calculateTotals();
  const insights = [];

  if (!transactions.length) {
    insights.push("Record transactions to activate your financial intelligence.");
  } else {
    if (totals.income === 0) {
      insights.push("Add your income to calculate a meaningful savings rate.");
    } else if (totals.expenses > totals.income) {
      insights.push("Your recorded expenses exceed your recorded income. Review your spending.");
    } else {
      insights.push(
        `You have retained ${totals.savingsRate.toFixed(1)}% of your recorded income after expenses.`
      );
    }

    const expenseGroups = {};

    transactions
      .filter(t => t.type === "expense")
      .forEach(t => {
        expenseGroups[t.category] =
          (expenseGroups[t.category] || 0) + Number(t.amount);
      });

    const largest = Object.entries(expenseGroups)
      .sort((a, b) => b[1] - a[1])[0];

    if (largest) {
      insights.push(
        `${largest[0]} is your largest recorded expense category at ${money(largest[1])}.`
      );
    }

    if (transactions.length >= 3) {
      insights.push(
        `You have recorded ${transactions.length} transactions. More history can improve your analysis.`
      );
    }
  }
  // MONTH-TO-MONTH SPENDING ANALYSIS
const now = new Date();

const currentMonth = now.getMonth();
const currentYear = now.getFullYear();

const previousDate = new Date(currentYear, currentMonth - 1, 1);
const previousMonth = previousDate.getMonth();
const previousYear = previousDate.getFullYear();

const currentSpending = {};
const previousSpending = {};

transactions
  .filter(t => t.type === "expense")
  .forEach(t => {
    const date = new Date(t.date + "T00:00:00");
    const category = t.category || "Other";
    const amount = Number(t.amount) || 0;

    if (
      date.getMonth() === currentMonth &&
      date.getFullYear() === currentYear
    ) {
      currentSpending[category] =
        (currentSpending[category] || 0) + amount;
    }

    if (
      date.getMonth() === previousMonth &&
      date.getFullYear() === previousYear
    ) {
      previousSpending[category] =
        (previousSpending[category] || 0) + amount;
    }
  });

const categories = new Set([
  ...Object.keys(currentSpending),
  ...Object.keys(previousSpending)
]);

categories.forEach(category => {
  const current = currentSpending[category] || 0;
  const previous = previousSpending[category] || 0;

  if (previous > 0) {
    const change = ((current - previous) / previous) * 100;

    
if (previous > 0 && current === 0) {
  insights.push(
    `No ${category} spending recorded this month yet. Last month: ${money(previous)}.`
  );
} else if (previous === 0 && current > 0) {
  insights.push(
    `${category} is a new spending category this month: ${money(current)}.`
  );
} else if (previous > 0 && current > 0) {
  const change = ((current - previous) / previous) * 100;

  if (change >= 20) {
    insights.push(
      `${category} spending increased by ${Math.round(change)}% compared with last month.`
    );
  } else if (change <= -20) {
    insights.push(
      `${category} spending decreased by ${Math.round(Math.abs(change))}% compared with last month.`
    );
  }
}

  }
});
  $("insights").innerHTML = insights.map(message => `
    <div class="insight-item">
      <span>✦</span>
      <p>${escapeHTML(message)}</p>
    </div>
  `).join("");
}


function renderHealthScore() {
  const totals = calculateTotals();

  const scoreRing = document.querySelector(".score-ring");

  if (
    transactions.length < 3 ||
    totals.income <= 0 ||
    totals.expenses <= 0
  ) {
    $("healthScore").textContent = "--";
    $("healthLabel").textContent = "Insufficient data";
    $("healthMessage").textContent =
      "Record at least 3 transactions, including income and expenses, to calculate your score.";
      $("healthRecommendations").innerHTML =
  "<p>✦ Add more transactions to receive personalised financial recommendations.</p>";

    scoreRing.style.background =
      "conic-gradient(#eaf0e9 360deg, #eaf0e9 360deg)";
    return;
  }

  // 1. Savings rate: maximum 50 points
  const savingsPoints = Math.min(
    50,
    Math.max(0, totals.savingsRate)
  );

  // 2. Budget management: maximum 30 points
  const budget = Number(
    document.getElementById("monthlyBudget")?.value
  ) || 0;

  const now = new Date();

  const monthlyExpenses = transactions
    .filter(t => {
      const date = new Date(t.date + "T00:00:00");

      return (
        t.type === "expense" &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      );
    })
    .reduce((sum, t) => sum + Number(t.amount), 0);

  let budgetPoints = 15;

  if (budget > 0) {
    const usage = (monthlyExpenses / budget) * 100;

    if (usage <= 50) {
      budgetPoints = 30;
    } else if (usage <= 80) {
      budgetPoints = 30 - ((usage - 50) / 30) * 15;
    } else if (usage <= 100) {
      budgetPoints = 15 - ((usage - 80) / 20) * 15;
    } else {
      budgetPoints = 0;
    }
  }

  // 3. Spending consistency: maximum 20 points
  const activeMonths = new Set();

  transactions.forEach(t => {
    const date = new Date(t.date + "T00:00:00");
    const monthKey =
      date.getFullYear() + "-" + date.getMonth();

    activeMonths.add(monthKey);
  });

  const consistencyPoints =
    (Math.min(activeMonths.size, 3) / 3) * 20;

  // Final score
  const score = Math.round(
    savingsPoints + budgetPoints + consistencyPoints
  );
  // Update visual score breakdown
$("savingsPoints").textContent =
  `${Math.round(savingsPoints)}/50`;

$("budgetPoints").textContent =
  `${Math.round(budgetPoints)}/30`;

$("consistencyPoints").textContent =
  `${Math.round(consistencyPoints)}/20`;

$("savingsBar").style.width =
  `${(savingsPoints / 50) * 100}%`;

$("budgetBar").style.width =
  `${(budgetPoints / 30) * 100}%`;

$("consistencyBar").style.width =
  `${(consistencyPoints / 20) * 100}%`;

  $("healthScore").textContent = score;

  $("healthLabel").textContent =
    score >= 80 ? "Excellent financial health" :
    score >= 60 ? "Good financial health" :
    score >= 40 ? "Room to improve" :
    "Needs attention";

  $("healthMessage").innerHTML =
    "Your score is based on savings, budget management and spending consistency." +
    (transactions.length < 5
        ? '<br><small>Based on limited data</small>'
        : "");

  scoreRing.style.background =
    `conic-gradient(#65a375 ${score * 3.6}deg, #eaf0e9 0deg)`;

// SMART FINANCIAL RECOMMENDATIONS
const recommendations = [];

if (totals.savingsRate < 20) {
  recommendations.push("Try to increase your savings by reducing unnecessary expenses.");
} else if (totals.savingsRate >= 50) {
  recommendations.push("Excellent savings! Keep maintaining this savings habit.");
}

if (budget <= 0) {
  recommendations.push("Set a monthly budget to monitor your spending.");
} else if (monthlyExpenses > budget) {
  recommendations.push("You have exceeded your monthly budget. Review your spending.");
} else if (monthlyExpenses >= budget * 0.8) {
  recommendations.push("You are close to your monthly budget limit.");
} else {
  recommendations.push("Your spending is within your monthly budget.");
}

const expenseGroups = {};

transactions
  .filter(t => t.type === "expense")
  .forEach(t => {
    expenseGroups[t.category] =
      (expenseGroups[t.category] || 0) + Number(t.amount);
  });

const largestCategory = Object.entries(expenseGroups)
  .sort((a, b) => b[1] - a[1])[0];

if (largestCategory) {
  recommendations.push(
    `Your highest spending category is ${escapeHTML(largestCategory[0])}. Review this category for possible savings.`
  );
}

if (activeMonths.size < 3) {
  recommendations.push("Record transactions regularly to build a stronger financial history.");
}


$("healthRecommendations").innerHTML =
  recommendations.map(item => {
    let status = "positive";

    if (item.toLowerCase().includes("exceeded")) {
      status = "danger";
    } else if (
      item.toLowerCase().includes("close") ||
      item.toLowerCase().includes("review") ||
      item.toLowerCase().includes("reduce") ||
      item.toLowerCase().includes("set a monthly budget")
    ) {
      status = "warning";
    }

    const icon =
      status === "positive" ? "✓" : "!";

    return `
      <div class="recommendation-item ${status}">
        <span class="recommendation-icon">${icon}</span>
        <p>${item}</p>
      </div>
    `;
  }).join("");

}

let cashflowChart = null;

function renderChart() {
  const canvas = $("cashflowChart");
  if (!canvas || typeof Chart === "undefined") return;

  const range = Number($("chartRange").value);
  const labels = [];
  const incomeData = [];
  const expenseData = [];

  const now = new Date();

  for (let i = range - 1; i >= 0; i--) {
    const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = month.getFullYear();
    const monthNumber = month.getMonth();

    labels.push(month.toLocaleDateString("en-IN", { month: "short" }));

    const monthly = transactions.filter(t => {
      const d = new Date(t.date + "T00:00:00");
      return d.getFullYear() === year && d.getMonth() === monthNumber;
    });

    incomeData.push(
      monthly.filter(t => t.type === "income")
        .reduce((s, t) => s + Number(t.amount), 0)
    );

    expenseData.push(
      monthly.filter(t => t.type === "expense")
        .reduce((s, t) => s + Number(t.amount), 0)
    );
  }

  if (cashflowChart) cashflowChart.destroy();

  cashflowChart = new Chart(canvas, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Income",
          data: incomeData,
          backgroundColor: "#70a77b",
          borderRadius: 5
        },
        {
          label: "Expenses",
          data: expenseData,
          backgroundColor: "#e9a18c",
          borderRadius: 5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom",
          labels: { usePointStyle: true, boxWidth: 7, font: { size: 10 } }
        }
      },
      scales: {
        x: { grid: { display: false } },
        y: {
          beginAtZero: true,
          grid: { color: "#eef1ed" },
          ticks: {
            font: { size: 9 },
            callback: value => "₹" + Number(value).toLocaleString("en-IN")
          }
        }
      }
    }
  });
}

function updateSimulator() {
  const monthly = Number($("monthlySaving").value);

  $("savingValue").textContent = money(monthly);
  $("sixMonths").textContent = money(monthly * 6);
  $("twelveMonths").textContent = money(monthly * 12);
}

function openModal() {
  $("transactionModal").hidden = false;
  $("date").value = today();
  $("description").focus();
}

function closeModal() {
  $("transactionModal").hidden = true;
}

$("addExpense").addEventListener("click", openModal);
$("closeModal").addEventListener("click", closeModal);
$("cancelModal").addEventListener("click", closeModal);

$("transactionModal").addEventListener("click", event => {
  if (event.target === $("transactionModal")) closeModal();
});
$("recordSalary").addEventListener("click", () => {
  const settings = JSON.parse(
    localStorage.getItem("moneywise.income") || "{}"
  );

  if (!Number(settings.salary) || Number(settings.salary) <= 0) {
    alert("Please save your salary details first.");
    return;
  }

  openModal();
  document.getElementById("description").value = "Salary";
  $("amount").value = Number(settings.salary);
  $("type").value = "income";
  $("category").value = "Salary";
  $("date").value = today();
});

$("transactionForm").addEventListener("submit",async event => {
  event.preventDefault();

  const amount = Number($("amount").value);
  const description = $("description").value.trim();
  const date = $("date").value;

  if (!description || !Number.isFinite(amount) || amount <= 0 || !date) {
    alert("Please enter valid transaction details.");
    return;
  }

  transactions.push({
    id: crypto.randomUUID(),
    description,
    amount,
    type: $("type").value,
    category: $("category").value,
    date
  });

  const { data: { user }, error: userError } =
  await supabaseClient.auth.getUser();

if (userError || !user) {
  transactions.pop();
  alert("Please log in again.");
  return;
}

const transaction = transactions[transactions.length - 1];

const { error } = await supabaseClient
  .from("expenses")
  .insert({
    user_id: user.id,
    amount: transaction.amount,
    type: transaction.type,
    category: transaction.category,
    description: transaction.description,
    transaction_date: transaction.date
  });

if (error) {
  transactions.pop();
  alert("Could not save transaction: " + error.message);
  return;
}
if (
  transaction.category?.toLowerCase() === "salary" &&
  transaction.type === "income"
) {
  const salaryMessage =
    `Salary of ₹${Number(transaction.amount).toLocaleString("en-IN")} recorded successfully.`;

  // MoneyWise notification panel
  addAppNotification("Salary Recorded", salaryMessage);

  // Windows / device notification with MoneyWise icon
  if (
    "Notification" in window &&
    Notification.permission === "granted" &&
    "serviceWorker" in navigator
  ) {
    navigator.serviceWorker.ready.then(registration => {
      registration.showNotification("MoneyWise - Salary Recorded", {
        body: salaryMessage,
        icon: "./icon-192.png",
        badge: "./icon-192.png"
      });
    });
  }
}
  saveTransactions();
  renderDashboard();
  updateBudgetDashboard();
  event.target.reset();
  closeModal();
});

$("chartRange").addEventListener("change", renderChart);
$("monthlySaving").addEventListener("input", updateSimulator);


$("exportPdf").addEventListener("click",async () => {
  if (!transactions.length) {
    alert("No transactions available to export.");
    return;
  }

  if (!window.jspdf) {
    alert("PDF library not loaded. Please refresh the page.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const { data: { user: currentUser }, error: userError } =
  await supabaseClient.auth.getUser();

if (userError || !currentUser) {
  alert("Please log in again.");
  return;
}
  const income = transactions
    .filter(t => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const expenses = transactions
    .filter(t => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  doc.setFontSize(20);
  doc.setTextColor(20, 37, 29);
  doc.text("MONEYWISE", 14, 20);

  doc.setFontSize(11);
  doc.setTextColor(57, 123, 87);
  doc.text("PERSONAL FINANCIAL STATEMENT", 14, 28);
  doc.setTextColor(32, 43, 37);
  doc.text(`Generated: ${today()}`, 14, 36);
  doc.text(`Account Holder: ${currentUser?.user_metadata?.full_name || "MoneyWise User"}`, 14, 44);
  doc.text(`Email: ${currentUser?.email || ""}`, 14, 52);
  doc.setDrawColor(57, 123, 87);
  doc.line(14, 60, 196, 60);

  doc.setFontSize(12);
  doc.setTextColor(20, 37, 29);
  doc.text(`Total Income: Rs. ${income.toFixed(2)}`, 14, 70);
  doc.text(`Total Expenses: Rs. ${expenses.toFixed(2)}`, 14, 78);
  doc.text(`Net Balance: Rs. ${(income - expenses).toFixed(2)}`, 14, 86);

  let y = 102;
  

  doc.setFontSize(10);
  doc.setTextColor(32, 43, 37);
  doc.text("DATE", 14, y);
  doc.text("DESCRIPTION", 42, y);
  doc.text("CATEGORY", 105, y);
  doc.text("TYPE", 150, y);
  doc.text("AMOUNT (Rs.)", 174, y);

  doc.line(14, y + 3, 196, y + 3);
  y += 11;

  transactions.forEach(t => {
    if (y > 275) {
      doc.addPage();
      y = 20;
    }

    const isIncome = t.type === "income";

doc.setTextColor(...(isIncome ? [57, 123, 87] : [180, 75, 75]));

doc.text(String(t.date || ""), 14, y);
doc.text(String(t.description || "").substring(0, 25), 42, y);
doc.text(String(t.category || "").substring(0, 17), 105, y);
doc.text(String(t.type || ""), 150, y);
doc.text(Number(t.amount).toFixed(2), 174, y);

doc.setTextColor(32, 43, 37);

    y += 9;
  });

  doc.save("MoneyWise-Financial-Statement.pdf");
});

$("date").value = today();

loadTransactions();
renderDashboard();
updateSimulator();
// ===================================
// MONEYWISE - SUPABASE AUTHENTICATION
// ===================================

let authMode = "login";
window.addEventListener("DOMContentLoaded", () => {
  const message = document.getElementById("authMessage");
  if (message) message.textContent = "";
});

const authScreen = document.getElementById("authScreen");
const authForm = document.getElementById("authForm");
const loginTab = document.getElementById("loginTab");
const signupTab = document.getElementById("signupTab");
const authSubmit = document.getElementById("authSubmit");
const authMessage = document.getElementById("authMessage");
// MONEYWISE DEMO MODE
document.getElementById("demoModeBtn").addEventListener("click", () => {
  isDemoMode = true;

  const now = new Date();
  const date = (monthOffset, day) => {
    const d = new Date(now.getFullYear(), now.getMonth() + monthOffset, day);
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")
    ].join("-");
  };

  transactions.splice(0, transactions.length,
    { id: "d1", description: "Monthly Salary", amount: 35000, type: "income", category: "Salary", date: date(0, 2) },
    { id: "d2", description: "Freelance Work", amount: 5000, type: "income", category: "Other", date: date(0, 8) },
    { id: "d3", description: "Grocery Shopping", amount: 4500, type: "expense", category: "Food", date: date(0, 5) },
    { id: "d4", description: "Monthly Rent", amount: 8000, type: "expense", category: "Bills", date: date(0, 3) },
    { id: "d5", description: "Transport", amount: 1800, type: "expense", category: "Transport", date: date(0, 10) },
    { id: "d6", description: "Shopping", amount: 6500, type: "expense", category: "Shopping", date: date(0, 12) },
    { id: "d7", description: "Food & Dining", amount: 3200, type: "expense", category: "Food", date: date(-1, 12) },
    { id: "d8", description: "Part-time Income", amount: 4000, type: "income", category: "Other", date: date(-1, 15) },
    { id: "d9", description: "Entertainment", amount: 2500, type: "expense", category: "Entertainment", date: date(0, 15) }
  );

  authScreen.hidden = true;

  $("monthlyBudget").value = 30000;
  $("monthlySalary").value = 35000;
  $("otherIncome").value = 5000;

  $("userDisplayName").textContent = "Demo User";
  $("profileDisplayName").textContent = "Demo User";
  $("profileEmail").textContent = "demo@moneywise.app";
  $("profileInitial").textContent = "D";

  if (!document.getElementById("demoBanner")) {
    document.querySelector(".welcome").insertAdjacentHTML(
      "afterend",
      '<div id="demoBanner" class="demo-banner">✦ DEMO MODE — Exploring with sample financial data</div>'
    );
  }

  renderDashboard();
  updateSimulator();
  document.getElementById("runDecisionAnalysis").click();

  $("addExpense").disabled = true;
  $("exportPdf").disabled = true;
});

// ==========================================
// MONEYWISE - FORGOT PASSWORD WITH EMAIL OTP
// ==========================================

const forgotPassword = document.getElementById("forgotPassword");

const resetPasswordForm = document.getElementById("resetPasswordForm");
const resetEmailStep = document.getElementById("resetEmailStep");
const resetOtpStep = document.getElementById("resetOtpStep");
const resetNewPasswordStep = document.getElementById("resetNewPasswordStep");

const resetEmail = document.getElementById("resetEmail");
const resetOtp = document.getElementById("resetOtp");

const sendResetOtp = document.getElementById("sendResetOtp");
const verifyResetOtp = document.getElementById("verifyResetOtp");

const resetMessage = document.getElementById("resetMessage");

// Open the reset screen when Forgot Password is clicked
forgotPassword.addEventListener("click", () => {
  authScreen.hidden = false;
  authForm.hidden = true;
  resetPasswordForm.hidden = false;

  resetEmailStep.hidden = false;
  resetOtpStep.hidden = true;
  resetNewPasswordStep.hidden = true;

  resetMessage.textContent = "";
  resetEmail.value = "";
  resetOtp.value = "";
});

// STEP 1: Send 6-digit OTP to registered email
sendResetOtp.addEventListener("click", async () => {
  const email = resetEmail.value.trim();

  if (!email) {
    resetMessage.textContent = "Please enter your registered email.";
    return;
  }

  resetMessage.textContent = "Sending verification code...";
  sendResetOtp.disabled = true;

  try {
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email);

    if (error) {
      resetMessage.textContent = error.message;
      return;
    }

    resetEmailStep.hidden = true;
    resetOtpStep.hidden = false;

    resetMessage.textContent =
      "6-digit OTP sent. Please check your email.";

    resetOtp.focus();

  } catch (error) {
    resetMessage.textContent = error.message || "Something went wrong.";
  } finally {
    sendResetOtp.disabled = false;
  }
});

// STEP 2: Verify the 6-digit OTP
verifyResetOtp.addEventListener("click", async () => {
  const email = resetEmail.value.trim();
  const token = resetOtp.value.trim();

  if (!/^\d{6}$/.test(token)) {
    resetMessage.textContent = "Please enter a valid 6-digit OTP.";
    return;
  }

  resetMessage.textContent = "Verifying OTP...";
  verifyResetOtp.disabled = true;

  try {
    const { error } = await supabaseClient.auth.verifyOtp({
      email,
      token,
      type: "recovery"
    });

    if (error) {
      resetMessage.textContent = error.message;
      return;
    }

    resetOtpStep.hidden = true;
    resetNewPasswordStep.hidden = false;

    resetMessage.textContent =
      "OTP verified! Create your new password.";

    document.getElementById("newPassword").focus();

  } catch (error) {
    resetMessage.textContent = error.message || "OTP verification failed.";
  } finally {
    verifyResetOtp.disabled = false;
  }
});

// STEP 3: Update the password
resetPasswordForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const password = document.getElementById("newPassword").value;
  const confirmPassword = document.getElementById("confirmPassword").value;

  if (password.length < 8) {
    resetMessage.textContent =
      "Password must be at least 8 characters.";
    return;
  }

  if (password !== confirmPassword) {
    resetMessage.textContent = "Passwords do not match.";
    return;
  }

  resetMessage.textContent = "Updating your password...";

  try {
    const { error } = await supabaseClient.auth.updateUser({
      password: password
    });

    if (error) {
      resetMessage.textContent = error.message;
      return;
    }

    await supabaseClient.auth.signOut();

    resetPasswordForm.hidden = true;
    authForm.hidden = false;

    authMessage.textContent =
      "Password updated successfully! You can now log in.";

    resetPasswordForm.reset();

    resetEmailStep.hidden = false;
    resetOtpStep.hidden = true;
    resetNewPasswordStep.hidden = true;

  } catch (error) {
    resetMessage.textContent =
      error.message || "Unable to update password.";
  }
});

const backToLogin = document.getElementById("backToLogin");
document.getElementById("toggleNewPassword").addEventListener("click", () => {
  const field = document.getElementById("newPassword");
  field.type = field.type === "password" ? "text" : "password";
});

document.getElementById("toggleConfirmPassword").addEventListener("click", () => {
  const field = document.getElementById("confirmPassword");
  field.type = field.type === "password" ? "text" : "password";
});

backToLogin.addEventListener("click", () => {
  resetPasswordForm.hidden = true;
  authForm.hidden = false;

  document.getElementById("newPassword").value = "";
  document.getElementById("confirmPassword").value = "";
  document.getElementById("resetMessage").textContent = "";
  authMessage.textContent = "";
});

function setAuthMode(mode) {
  authMode = mode;

  loginTab.classList.toggle("active", mode === "login");
  signupTab.classList.toggle("active", mode === "signup");

  authSubmit.textContent =
    mode === "login" ? "Login" : "Create Account";

  authMessage.textContent = "";
  const nameField = document.getElementById("nameField");
const authName = document.getElementById("authName");

nameField.hidden = mode !== "signup";
authName.required = mode === "signup";
}
setAuthMode("login");

const profileButton = document.getElementById("profileMenuButton");
const profileDropdown = document.getElementById("profileDropdown");

function toggleProfileMenu() {
  profileDropdown.hidden = !profileDropdown.hidden;
}

profileButton.addEventListener("click", toggleProfileMenu);


document.getElementById("logoutBtn").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert(error.message);
    return;
  }

  profileDropdown.hidden = true;
  authScreen.hidden = false;
  setAuthMode("login");
});
const editProfileModal = document.getElementById("editProfileModal");

document.getElementById("profileSettingsBtn").addEventListener("click", async () => {
  const { data, error } = await supabaseClient.auth.getUser();

  if (error || !data.user) {
    alert("Unable to load your profile.");
    return;
  }

  document.getElementById("editProfileName").value =
    data.user.user_metadata?.full_name || "";

  document.getElementById("editProfileEmail").value =
    data.user.email || "";

  editProfileModal.hidden = false;
});

document.getElementById("editProfileForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const fullName = document.getElementById("editProfileName").value.trim();
  const message = document.getElementById("editProfileMessage");

  if (!fullName) {
    message.textContent = "Name cannot be empty.";
    return;
  }

  message.textContent = "Saving changes...";

  const { data, error } = await supabaseClient.auth.updateUser({
    data: { full_name: fullName }
  });

  if (error) {
    message.textContent = error.message;
    return;
  }

  document.getElementById("userDisplayName").textContent = fullName;
  document.querySelector(".profile strong").textContent = fullName;

  editProfileModal.hidden = true;
  message.textContent = "";
});
function closeEditProfile() {
  editProfileModal.hidden = true;
  document.getElementById("editProfileMessage").textContent = "";
}

document.getElementById("cancelEditProfile").addEventListener("click", closeEditProfile);

loginTab.addEventListener("click", () => setAuthMode("login"));
function showDashboard(user) {
  activeNotificationUserId = user.id;

recentNotifications = JSON.parse(
  localStorage.getItem(`moneywise.notifications.${user.id}`) || "[]"
);

renderNotifications();
    const name =
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "User";

    const initial = name.trim().charAt(0).toUpperCase();

    document.getElementById("userDisplayName").textContent = name;
    document.getElementById("profileInitial").textContent = initial;
    document.getElementById("profileDisplayName").textContent = name;
    document.getElementById("profileEmail").textContent = user.email || "";

    authScreen.hidden = true;
    showNotificationPrompt();
    loadCloudTransactions(user);
    loadIncomeSettings(user);
}
async function loadIncomeSettings(user) {
  const { data, error } = await supabaseClient
    .from("income_settings")
    .select("salary, other_income, frequency, next_payday")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Could not load income settings:", error);
    return;
  }
  

  if (!data) return;

  const settings = {
    salary: Number(data.salary) || 0,
    otherIncome: Number(data.other_income) || 0,
    frequency: data.frequency || "monthly",
    nextPayday: data.next_payday || ""
  };

  localStorage.setItem(
    "moneywise.income",
    JSON.stringify(settings)
  );

  $("monthlySalary").value = settings.salary;
  $("otherIncome").value = settings.otherIncome;
  $("payFrequency").value = settings.frequency;
  $("nextPayday").value = settings.nextPayday;

  updateIncomeSummary();
  checkSalaryReminder();
}

function checkSalaryReminder() {
  const settings = JSON.parse(
    localStorage.getItem("moneywise.income") || "{}"
  );

  const currentDate = today();
  const payday = settings.nextPayday;
  const salary = Number(settings.salary) || 0;

  if (!payday || currentDate < payday || salary <= 0) {
    $("salaryReminder").hidden = true;
    return;
  }

  $("salaryReminder").hidden = false;

  const message =
    `Your payday is due! Record your salary of ₹${salary.toLocaleString("en-IN")}.`;

  $("salaryReminderMessage").textContent = message;

const salaryNoticeKey = `moneywise.salaryNotice.${activeNotificationUserId}.${payday}`;
  if (localStorage.getItem(salaryNoticeKey) === "shown") {
    return;
  }

  // Show inside MoneyWise notification panel
  addAppNotification("Salary Reminder", message);

  // Show Windows/browser notification
  if (
  "Notification" in window &&
  Notification.permission === "granted"
) {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.ready.then((registration) => {
      registration.showNotification("MoneyWise - Salary Reminder", {
        body: message,
        icon: "./icon-192.png"
      });
    });
  } else {
    new Notification("MoneyWise - Salary Reminder", {
      body: message
    });
  }
}

  localStorage.setItem(salaryNoticeKey, "shown");
}

const monthlyBudgetInput = document.getElementById("monthlyBudget");
async function loadCloudTransactions(user) {
  if (isDemoMode) {
  console.log("Demo Mode: Cloud transactions skipped.");
  return;
}
  if (!user || !user.id) return;

  const { data, error } = await supabaseClient
    .from("expenses")
    .select("id, description, amount, type, category, transaction_date")
    .eq("user_id", user.id)
    .order("transaction_date", { ascending: false });

  if (error) {
  console.error("Could not load transactions:", error.message);

  loadTransactions();
  renderDashboard();
  updateBudgetDashboard();
  return;
}

  transactions.splice(
    0,
    transactions.length,
    ...data.map(item => ({
      id: item.id,
      description: item.description,
      amount: Number(item.amount),
      type: item.type,
      category: item.category,
      date: item.transaction_date
    }))
  );
  saveTransactions();
  renderDashboard();
  updateBudgetDashboard();
}

signupTab.addEventListener("click", () => setAuthMode("signup"));

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("authEmail").value.trim();
  const password = document.getElementById("authPassword").value;

  authSubmit.disabled = true;
  authSubmit.textContent = "Please wait...";
  authMessage.textContent = "";

  try {
    if (authMode === "signup") {
      const fullName = document.getElementById("authName").value.trim();

const {data,error}=await supabaseClient.auth.signUp({
  email,
  password,
  options: {
    data: {
      full_name: fullName
    }
  }
});
      if (error) throw error;

      if (data.session) {
        showDashboard(data.user);
        authMessage.textContent = "";
      } else {
        authMessage.textContent =
          "Account created! Check your email to confirm your account.";
      }
    } else {
      const {data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      if (data.user) showDashboard(data.user);
    }
  } catch (error) {
    authMessage.textContent = error.message;
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent =
      authMode === "login" ? "Login" : "Create Account";
  }
});

// Restore an existing login session
(async function checkExistingSession() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    authMessage.textContent = error.message;
    return;
  }

 if (data.session) {
  showDashboard(data.session.user);
}
})();
// Show or hide password
const togglePassword = document.getElementById("togglePassword");
const passwordInput = document.getElementById("authPassword");

togglePassword.addEventListener("click", () => {
  const isHidden = passwordInput.type === "password";

  passwordInput.type = isHidden ? "text" : "password";
  togglePassword.textContent = isHidden ? "🙈" : "👁";
});

// MONEYWISE SIDEBAR NAVIGATION
const moneyWiseNavLinks = document.querySelectorAll(".sidebar .nav-link");
const moneyWiseBreadcrumb = document.querySelector(".breadcrumb strong");

moneyWiseNavLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    const targetId = link.getAttribute("href").slice(1);
    const targetSection = document.getElementById(targetId);

    if (!targetSection) {
      event.preventDefault();
      alert("This section is coming soon!");
      return;
    }

    event.preventDefault();

    moneyWiseNavLinks.forEach((item) => {
      item.classList.remove("active");
    });

    link.classList.add("active");

    const sectionName = link.querySelector("span").textContent;
    moneyWiseBreadcrumb.textContent = sectionName;

    targetSection.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  });
});

// MONEYWISE BUDGET AUTOPILOT


async function updateBudgetDashboard() {
  if (isDemoMode) {
  const budget = 30000;
  const now = new Date();

  const spent = transactions
    .filter(t => {
      const d = new Date(t.date + "T00:00:00");
      return t.type === "expense" &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear();
    })
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const remaining = budget - spent;
  const percent = (spent / budget) * 100;

  $("budgetSpent").textContent = money(spent);
  $("budgetRemaining").textContent = money(remaining);
  $("budgetProgressBar").style.width = Math.min(percent, 100) + "%";
  $("budgetMessage").textContent =
    `Demo budget: ${percent.toFixed(1)}% used.`;

  $("categoryBudgets").innerHTML =
    "<p>Demo category limits: Food ₹8,000 · Transport ₹3,000 · Shopping ₹5,000 · Bills ₹10,000</p>";

  return;
}
  const { data: { user } } = await supabaseClient.auth.getUser();

  if (!user) return;

  const budgetKey = `moneywise.budget.${user.id}`;
  const savedBudget = localStorage.getItem(budgetKey);

  if (savedBudget !== null) {
    monthlyBudgetInput.value = savedBudget;
  }

  const monthlyBudget = Number(monthlyBudgetInput.value) || 0;

  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();

  const monthlyExpenses = transactions.filter((transaction) => {
    const date = new Date(transaction.date + "T00:00:00");

    return (
      transaction.type === "expense" &&
      date.getMonth() === currentMonth &&
      date.getFullYear() === currentYear
    );
  });

  const totalSpent = monthlyExpenses.reduce(
    (total, transaction) => total + Number(transaction.amount),
    0
  );
// CATEGORY-WISE BUDGETS
const categoryBudgetKey = `moneywise.categoryBudgets.${user.id}`;
const categoryBudgetLimits = JSON.parse(
  localStorage.getItem(categoryBudgetKey) || "{}"
);

const categories = [
  "Food",
  "Transport",
  "Shopping",
  "Bills",
  "Entertainment",
  "Health",
  "Education",
  "Other"
];

const categoryBudgetContainer =
  document.getElementById("categoryBudgets");

categoryBudgetContainer.innerHTML = "";

categories.forEach(category => {
  const spent = monthlyExpenses
    .filter(transaction => transaction.category === category)
    .reduce((total, transaction) => total + Number(transaction.amount), 0);

  const limit = Number(categoryBudgetLimits[category]) || 0;
  const percent = limit > 0
  ? Math.min((spent / limit) * 100, 100)
  : 0;
  
if (limit > 0) {
  const monthKey = new Date().toISOString().slice(0, 7);

  let alertLevel = "";

  if (percent >= 100) {
    alertLevel = "100";
  } else if (percent >= 80) {
    alertLevel = "80";
  }

  if (alertLevel) {
    const key = `moneywise.alert.${user.id}.${category}.${monthKey}.${alertLevel}`;

    if (!localStorage.getItem(key)) {
      const title = alertLevel === "100"
        ? "Category budget exceeded!"
        : "Category budget warning!";

      const message = alertLevel === "100"
        ? `${category} budget is fully used. Spent ₹${spent.toFixed(2)}.`
        : `${category} budget is ${percent.toFixed(1)}% used.`;

      addAppNotification(title, message);

      if ("Notification" in window && Notification.permission === "granted") {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.ready.then((registration) => {
      registration.showNotification(title, {
        body: message,
        icon: "./moneywise-icon-192.png",
        badge: "./moneywise-icon-192.png",
        tag: key
      });
    }).catch((error) => {
      console.error("Category notification error:", error);
    });
  } else {
    new Notification(title, {
      body: message,
      icon: "./moneywise-icon-192.png"
    });
  }
}

      localStorage.setItem(key, "sent");
    }
  }
}


  const item = document.createElement("div");
  item.innerHTML = `
    <h4>${category}</h4>
    <p>Spent: ₹${spent.toFixed(2)}</p>
    <input type="number" min="0" placeholder="Set category limit"
      value="${limit || ""}" data-category="${category}">
      <p style="color:${limit - spent < 0 ? '#dc2626' : 'inherit'};">
  ${limit
    ? (limit - spent < 0
        ? "Over budget by ₹" + Math.abs(limit - spent).toFixed(2)
        : "Remaining: ₹" + (limit - spent).toFixed(2))
    : "No limit set"}
</p>
    <div class="category-progress">
  <div class="category-progress-bar" style="width: ${percent}%; background: ${percent >= 100 ? '#dc2626' : percent >= 80 ? '#f59e0b' : '#347b50'}"></div>
</div>
<p>${limit > 0 ? `${percent.toFixed(1)}% of limit used` : "Set a limit to track progress"}</p>
  `;

  categoryBudgetContainer.appendChild(item);
});

categoryBudgetContainer
  .querySelectorAll("input[data-category]")
  .forEach(input => {
    input.addEventListener("change", () => {
      categoryBudgetLimits[input.dataset.category] =
        Number(input.value) || 0;

      localStorage.setItem(
        categoryBudgetKey,
        JSON.stringify(categoryBudgetLimits)
      );

      updateBudgetDashboard();
    });
  });
  const remaining = monthlyBudget - totalSpent;
  // MONEYWISE BUDGET ALERTS
if (monthlyBudget > 0) {
  const monthKey =
    new Date().getFullYear() + "-" + new Date().getMonth();

  let alertType = "";

  if (totalSpent >= monthlyBudget) {
    alertType = "exceeded";
  } else if (totalSpent >= monthlyBudget * 0.8) {
    alertType = "approaching";
  }

const alertKey = `moneywise-alert.${activeNotificationUserId}.${monthKey}.${alertType}`;
  if (alertType && !localStorage.getItem(alertKey)) {
    const title = alertType === "exceeded"
      ? "Monthly budget exceeded!"
      : "Budget warning!";

    const message = alertType === "exceeded"
      ? "You have exceeded your monthly budget."
      : "You have used 80% of your monthly budget.";

    addAppNotification(title, message);

    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, {
        body: message,
        icon: "./icon-192.png"
      });
    }

    localStorage.setItem(alertKey, "shown");
  }
}

  document.getElementById("budgetSpent").textContent =
    "₹" + totalSpent.toFixed(2);

  const budgetRemainingElement =
  document.getElementById("budgetRemaining");

budgetRemainingElement.textContent = remaining < 0
  ? `Over budget by ₹${Math.abs(remaining).toFixed(2)}`
  : `Remaining: ₹${remaining.toFixed(2)}`;

budgetRemainingElement.style.color =
  remaining < 0 ? "#dc2626" : "";

  const percentage = monthlyBudget > 0
    ? (totalSpent / monthlyBudget) * 100
    : 0;

  document.getElementById("budgetProgressBar").style.width =
    Math.min(percentage, 100) + "%";
    document.getElementById("budgetProgressBar").style.background =
  percentage >= 100 ? "#dc2626" :
  percentage >= 80 ? "#f59e0b" :
  "#347b50";

  const message = document.getElementById("budgetMessage");

  if (monthlyBudget <= 0) {
    message.textContent = "Set your monthly budget to begin.";
  } else if (remaining < 0) {
    message.textContent = "You have exceeded your monthly budget.";
  } else {
    message.textContent =
      "You have used " + percentage.toFixed(1) +
      "% of your monthly budget.";
  }
}

monthlyBudgetInput.addEventListener("input", async () => {
  const { data: { user } } = await supabaseClient.auth.getUser();

  if (!user) return;

  localStorage.setItem(
    `moneywise.budget.${user.id}`,
    monthlyBudgetInput.value
  );

  updateBudgetDashboard();
});

updateBudgetDashboard();


// REGISTER MONEYWISE SERVICE WORKER

if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register(
        "./service-worker.js"
      );

      console.log("MoneyWise service worker registered:", registration);
    } catch (error) {
      console.error("Service worker registration failed:", error);
    }
  });
}

// MONEYWISE NOTIFICATION PERMISSION

const enableNotificationsButton =
  document.getElementById("enableNotifications");
  if ("Notification" in window && Notification.permission === "granted") {
  enableNotificationsButton.textContent = "Notifications Enabled";
  enableNotificationsButton.disabled = true;
}

enableNotificationsButton.addEventListener("click", async () => {
  if (!("Notification" in window)) {
    alert("Your browser does not support notifications.");
    return;
  }

  const permission = await Notification.requestPermission();

  if (permission === "granted") {
    alert("Notifications enabled successfully!");
    enableNotificationsButton.textContent = "Notifications Enabled";
    enableNotificationsButton.disabled = true;
  } else {
    alert("Notification permission was not granted.");
  }
});
function showNotificationPrompt() {
  if (!("Notification" in window)) return;
  if (Notification.permission !== "default") return;
  if (document.getElementById("moneyWisePrompt")) return;

  const prompt = document.createElement("div");
  prompt.id = "moneyWisePrompt";

  prompt.innerHTML = `
    <div style="
      position: fixed;
      bottom: 24px;
      right: 24px;
      width: 270px;
      background: #f4f1e8;
      color: #173d32;
      padding: 15px;
      border-radius: 12px;
      box-shadow: 0 4px 18px #0002;
      z-index: 99999;
      font-family: inherit;
    ">
      <strong>🔔 MoneyWise Alerts</strong>

      <p style="font-size: 12px; margin: 8px 0 12px;">
        Get notified when your budget is almost exceeded.
      </p>

      <div style="display:flex; gap:8px;">
        <button id="mwEnable" style="
          flex:1; background:#285c40; color:white;
          border:0; padding:8px; border-radius:7px;
          cursor:pointer;
        ">Enable</button>

        <button id="mwLater" style="
          flex:1; background:transparent; color:#285c40;
          border:1px solid #285c40; padding:8px;
          border-radius:7px; cursor:pointer;
        ">Later</button>
      </div>
    </div>
  `;

  document.body.appendChild(prompt);

  document.getElementById("mwEnable").onclick = async () => {
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      alert("Notifications enabled!");
    }
    prompt.remove();
  };

  document.getElementById("mwLater").onclick = () => {
    prompt.remove();
  };
}


// MONEYWISE NOTIFICATION PANEL
const notificationBell = document.getElementById("notificationBell");
const notificationPanel = document.getElementById("notificationPanel");
const notificationList = document.getElementById("notificationList");
const clearNotifications = document.getElementById("clearNotifications");

let activeNotificationUserId = null;
let recentNotifications = [];

function renderNotifications() {
  notificationList.innerHTML = "";

  if (recentNotifications.length === 0) {
    notificationList.innerHTML =
      '<p class="notification-empty">No recent notifications.</p>';
    return;
  }

  recentNotifications.forEach((item) => {
    const message = document.createElement("div");
    message.className = "notification-item";
    const icon = document.createElement("img");
icon.src = "./moneywise-icon-192.png";
icon.alt = "MoneyWise";
icon.style.cssText =
  "width:36px;height:36px;object-fit:contain;border-radius:8px;";

message.appendChild(icon);

    const heading = document.createElement("strong");
    heading.textContent = item.title;

    const body = document.createElement("p");
    body.textContent = item.message;

    const date = document.createElement("small");
    date.textContent = item.time;

    message.append(heading, body, date);
    notificationList.appendChild(message);
  });
}

function addAppNotification(title, message) {
  if (!activeNotificationUserId) return;

  recentNotifications.unshift({
    title,
    message,
    time: new Date().toLocaleString("en-IN")
  });

  recentNotifications = recentNotifications.slice(0, 10);

  localStorage.setItem(
    `moneywise.notifications.${activeNotificationUserId}`,
    JSON.stringify(recentNotifications)
  );

  renderNotifications();
}

notificationBell.addEventListener("click", () => {
  notificationPanel.hidden = !notificationPanel.hidden;
  renderNotifications();
});

clearNotifications.addEventListener("click", () => {
  recentNotifications = [];

  if (activeNotificationUserId) {
    localStorage.removeItem(
      `moneywise.notifications.${activeNotificationUserId}`
    );
  }

  renderNotifications();
});

document.addEventListener("click", (event) => {
  if (
    !notificationPanel.contains(event.target) &&
    !notificationBell.contains(event.target)
  ) {
    notificationPanel.hidden = true;
  }
});

renderNotifications();

// MONEYWISE INCOME SETTINGS
document.getElementById("saveIncome").addEventListener("click", async () => {
  const { data: { user }, error: userError } =
    await supabaseClient.auth.getUser();

  if (userError || !user) {
    alert("Please log in again.");
    return;
  }

  const salary =
    Number(document.getElementById("monthlySalary").value) || 0;

  const otherIncome =
    Number(document.getElementById("otherIncome").value) || 0;

  const frequency =
    document.getElementById("payFrequency").value;

  const nextPayday =
    document.getElementById("nextPayday").value;

  const { error } = await supabaseClient
    .from("income_settings")
    .upsert({
      user_id: user.id,
      salary: salary,
      other_income: otherIncome,
      frequency: frequency,
      next_payday: nextPayday || null,
      updated_at: new Date().toISOString()
    }, {
      onConflict: "user_id"
    });

  if (error) {
    alert("Could not save income: " + error.message);
    return;
  }

localStorage.setItem("moneywise.income", JSON.stringify({
  salary,
  otherIncome,
  frequency,
  nextPayday
}));

updateIncomeSummary();
loadIncomeSettings(user);
  alert("Income details saved successfully!");
});
// MONEYWISE FINANCIAL DECISION ENGINE
document.getElementById("runDecisionAnalysis").addEventListener("click", () => {
  const summary = document.getElementById("decisionSummary");
  const results = document.getElementById("decisionResults");

const currentMonth = new Date().toISOString().slice(0, 7);

const expenses = transactions.filter(t =>
  t.type === "expense" &&
  String(t.date).slice(0, 7) === currentMonth
);
  if (!expenses.length) {
    summary.textContent = "Record expenses to receive recommendations.";
    results.hidden = true;
    return;
  }

  const categoryTotals = {};

  expenses.forEach(t => {
    const category = t.category || "Other";
    categoryTotals[category] =
      (categoryTotals[category] || 0) + Number(t.amount);
  });

  const [category, amount] = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])[0];

  const suggestedSaving = Math.round(amount * 0.10);
  const newLimit = amount - suggestedSaving;

  summary.innerHTML = `
    <p><strong>Spending to review:</strong> ${escapeHTML(category)}</p>
    <p><strong>Recorded spending:</strong> ${money(amount)}</p>
  `;

  results.innerHTML = `
    <div class="decision-recommendation">
      <h4>✦ Recommended Action</h4>
      <p>Consider reducing your ${escapeHTML(category)} spending target by 10%.</p>
      <p><strong>Suggested target:</strong> ${money(newLimit)}</p>
      <p><strong>Potential savings:</strong> ${money(suggestedSaving)}</p>

      <div class="decision-actions">
        <button type="button" id="approveDecision">✓ Approve</button>
        <button type="button" id="rejectDecision">✕ Reject</button>
      </div>

      <p id="decisionStatus" aria-live="polite"></p>
    </div>
  `;

  results.hidden = false;

  document.getElementById("approveDecision").addEventListener("click", async () => {
    if (isDemoMode) {
  document.getElementById("decisionStatus").textContent =
    "✓ Demo approval recorded. Your real account budgets are unchanged.";
  return;
}
const { data: { session }, error } =
  await supabaseClient.auth.getSession();

const user = session?.user;

if (error || !user) {
  document.getElementById("decisionStatus").textContent =
    "Login session not found. Please log in again.";
  return;
}
  if (!user) {
    document.getElementById("decisionStatus").textContent =
      "Please log in to apply this budget change.";
    return;
  }

  const categoryBudgetKey = `moneywise.categoryBudgets.${user.id}`;
  const categoryBudgetLimits = JSON.parse(
    localStorage.getItem(categoryBudgetKey) || "{}"
  );

  categoryBudgetLimits[category] = newLimit;

  localStorage.setItem(
    categoryBudgetKey,
    JSON.stringify(categoryBudgetLimits)
  );

  await updateBudgetDashboard();

  document.getElementById("decisionStatus").textContent =
    "✓ Approved! " + category + " budget updated to " + money(newLimit);
});

  document.getElementById("rejectDecision").addEventListener("click", () => {
    document.getElementById("decisionStatus").textContent =
      "Recommendation rejected. No budget settings were changed.";
  });
});