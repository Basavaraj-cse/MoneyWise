(() => {
  const KEY = 'pocketwise.transactions.v1';
  const BUDGET_KEY = 'pocketwise.monthlyBudget.v1';

  const fmt = n => '₹' + Number(n || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 0
  });

  const todayISO = () => {
    const d = new Date();
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  };

  const monthKey = d => d.slice(0, 7);
  const parseDate = d => new Date(d + 'T12:00:00');

  const esc = s => String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);

  const icons = {
    'Food & dining': '🍽',
    Shopping: '🛍',
    Transport: '🚌',
    Bills: '🧾',
    Health: '✚',
    Entertainment: '🎬',
    Salary: '💰',
    Other: '•'
  };

  const classNames = {
    'Food & dining': 'food',
    Shopping: 'shopping',
    Transport: 'transport',
    Bills: 'bills',
    Health: 'health',
    Entertainment: 'entertainment',
    Salary: 'salary',
    Other: 'other'
  };

  function dateFor(day) {
    const d = new Date();
    d.setDate(Math.min(day, 28));
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  const demo = [
    { id: 'd1', name: 'Monthly salary', category: 'Salary', date: dateFor(2), amount: 58000, type: 'income', note: 'November salary' },
    { id: 'd2', name: 'Grocery store', category: 'Food & dining', date: dateFor(3), amount: 1840, type: 'expense', note: 'Weekly groceries' },
    { id: 'd3', name: 'Metro card recharge', category: 'Transport', date: dateFor(5), amount: 500, type: 'expense', note: '' },
    { id: 'd4', name: 'Electricity bill', category: 'Bills', date: dateFor(8), amount: 2160, type: 'expense', note: 'Monthly bill' },
    { id: 'd5', name: 'New headphones', category: 'Shopping', date: dateFor(11), amount: 3299, type: 'expense', note: '' },
    { id: 'd6', name: 'Weekend brunch', category: 'Food & dining', date: dateFor(14), amount: 920, type: 'expense', note: 'Cafe' },
    { id: 'd7', name: 'Freelance project', category: 'Salary', date: dateFor(17), amount: 8500, type: 'income', note: 'Design work' },
    { id: 'd8', name: 'Movie night', category: 'Entertainment', date: dateFor(19), amount: 780, type: 'expense', note: 'Tickets and snacks' },
    { id: 'd9', name: 'Pharmacy', category: 'Health', date: dateFor(21), amount: 640, type: 'expense', note: 'Vitamins' }
  ];

  let transactions;

  try {
    transactions = JSON.parse(localStorage.getItem(KEY));
  } catch {
    transactions = null;
  }

  if (!Array.isArray(transactions)) {
    transactions = demo;
    localStorage.setItem(KEY, JSON.stringify(transactions));
  }

  let budget = Number(localStorage.getItem(BUDGET_KEY)) || 25000;

  const list = document.querySelector('#transaction-list');
  const modal = document.querySelector('#transaction-modal');
  const form = document.querySelector('#transaction-form');

  function save() {
    localStorage.setItem(KEY, JSON.stringify(transactions));
  }

  function currentMonthItems() {
    const m = monthKey(todayISO());
    return transactions.filter(t => monthKey(t.date) === m);
  }

  function render() {
    const now = new Date();

    document.querySelector('#today-label').textContent =
      now.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });

    const items = currentMonthItems();

    const income = items
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const spent = items
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    document.querySelector('#income-value').textContent = fmt(income);
    document.querySelector('#spent-value').textContent = fmt(spent);
    document.querySelector('#balance-value').textContent = fmt(income - spent);

    document.querySelector('#income-expense-ratio').textContent =
      income ? Math.round(((income - spent) / income) * 100) + '%' : '0%';

    const percent = budget ? Math.round((spent / budget) * 100) : 0;
    const safe = Math.min(percent, 100);

    document.querySelector('#budget-percent').textContent = percent + '%';
    document.querySelector('#budget-spend').textContent = fmt(spent);
    document.querySelector('#budget-limit').textContent = fmt(budget);

    document.querySelector('#budget-left').textContent =
      spent > budget
        ? fmt(spent - budget) + ' over budget'
        : fmt(Math.max(0, budget - spent)) + ' left';

    document.querySelector('#budget-ring').style.background =
      `conic-gradient(${percent > 100 ? '#d9826f' : '#5d9367'} ${safe * 3.6}deg, #e9efe8 ${safe * 3.6}deg 360deg)`;

    document.querySelector('#budget-progress-fill').style.width = safe + '%';

    document.querySelector('#budget-progress-fill').style.background =
      percent > 100 ? '#d9826f' : '#5d9367';

    drawChart();
    renderTransactions();
  }

  function renderTransactions() {
    const q = document.querySelector('#search-input').value.trim().toLowerCase();
    const cat = document.querySelector('#category-filter').value;

    const filtered = [...transactions]
      .filter(t =>
        (cat === 'all' || t.category === cat) &&
        (!q || [t.name, t.category, t.note].join(' ').toLowerCase().includes(q))
      )
      .sort((a, b) => b.date.localeCompare(a.date));

    list.innerHTML = filtered.map(t => {
      const c = classNames[t.category] || 'other';

      return `<tr>
        <td>
          <div class="transaction-name">
            <span class="transaction-icon cat-${c}">${icons[t.category] || '•'}</span>
            <span>${esc(t.name)}</span>
          </div>
        </td>
        <td><span class="category-tag">${esc(t.category)}</span></td>
        <td>${parseDate(t.date).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        })}</td>
        <td class="amount ${t.type}">
          ${t.type === 'income' ? '+' : '−'} ${fmt(t.amount)}
        </td>
        <td>
          <button class="delete-button"
            data-delete="${esc(t.id)}"
            title="Delete ${esc(t.name)}"
            aria-label="Delete ${esc(t.name)}">×</button>
        </td>
      </tr>`;
    }).join('');

    document.querySelector('#empty-state').hidden = filtered.length > 0;

    document.querySelector('#transaction-count').textContent =
      `Showing ${filtered.length} transaction${filtered.length === 1 ? '' : 's'}`;
  }

  function drawChart() {
    const isWeek = document.querySelector('#chart-period').value === 'week';

    const labels = [];
    const income = [];
    const expense = [];

    if (isWeek) {
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);

        const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
        const key = local.toISOString().slice(0, 10);

        const day = transactions.filter(t => t.date === key);

        labels.push(d.toLocaleDateString('en-IN', { weekday: 'short' }));

        income.push(day.filter(t => t.type === 'income')
          .reduce((s, t) => s + Number(t.amount), 0));

        expense.push(day.filter(t => t.type === 'expense')
          .reduce((s, t) => s + Number(t.amount), 0));
      }
    } else {
      const year = new Date().getFullYear();
      const month = new Date().getMonth();
      const days = new Date(year, month + 1, 0).getDate();
      const count = 7;

      for (let i = 0; i < count; i++) {
        const start = Math.floor(i * days / count) + 1;
        const end = Math.floor((i + 1) * days / count);
        const key = `${year}-${String(month + 1).padStart(2, '0')}-`;

        labels.push(`${start}–${end}`);

        const group = transactions.filter(t =>
          t.date >= key + String(start).padStart(2, '0') &&
          t.date <= key + String(end).padStart(2, '0')
        );

        income.push(group.filter(t => t.type === 'income')
          .reduce((s, t) => s + Number(t.amount), 0));

        expense.push(group.filter(t => t.type === 'expense')
          .reduce((s, t) => s + Number(t.amount), 0));
      }
    }

    const max = Math.max(5000, ...income, ...expense) * 1.12;
    const x = i => i * 700 / (labels.length - 1);
    const y = v => 210 - (v / max) * 200;

    const points = values =>
      values.map((v, i) => `${x(i)},${y(v)}`).join(' ');

    const area = (values, color) =>
      `<polyline points="${points(values)}"
        fill="none" stroke="${color}" stroke-width="3"
        stroke-linecap="round" stroke-linejoin="round"
        vector-effect="non-scaling-stroke"/>` +
      values.map((v, i) =>
        `<circle cx="${x(i)}" cy="${y(v)}" r="3.5"
          fill="${color}" stroke="#fff" stroke-width="2"
          vector-effect="non-scaling-stroke"/>`
      ).join('');

    document.querySelector('#spending-chart').innerHTML =
      area(income, '#6d9e74') + area(expense, '#e9a18c');

    document.querySelector('#chart-labels').innerHTML =
      labels.map(v => `<span>${esc(v)}</span>`).join('');
  }

  function showModal() {
  modal.hidden = false;
  document.body.classList.add('modal-open');
  form.reset();
  form.elements.date.value = todayISO();
  setTimeout(() => form.elements.name.focus(), 20);
}

function hideModal() {
  modal.hidden = true;
  document.body.classList.remove('modal-open');
}

  let toastTimer;

  function toast(message) {
    const el = document.querySelector('#toast');
    el.textContent = message;
    el.classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() =>
      el.classList.remove('show'), 2400);
  }

  document.querySelectorAll('#add-top, #empty-add')
    .forEach(b => b.addEventListener('click', showModal));

  document.querySelectorAll('[data-close]')
    .forEach(b => b.addEventListener('click', hideModal));

  modal.addEventListener('click', e => {
    if (e.target === modal) hideModal();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') hideModal();
  });

  form.addEventListener('submit', e => {
    e.preventDefault();

    const data = Object.fromEntries(new FormData(form));

    transactions.unshift({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      name: data.name.trim(),
      amount: Number(data.amount),
      type: data.type,
      category: data.category,
      date: data.date,
      note: data.note.trim()
    });

    save();
    render();
    hideModal();
    toast('Transaction added successfully');
  });

  list.addEventListener('click', e => {
    const btn = e.target.closest('[data-delete]');
    if (!btn) return;

    transactions = transactions.filter(t => t.id !== btn.dataset.delete);

    save();
    render();
    toast('Transaction deleted');
  });

  document.querySelector('#search-input')
    .addEventListener('input', renderTransactions);

  document.querySelector('#category-filter')
    .addEventListener('change', renderTransactions);

  document.querySelector('#chart-period')
    .addEventListener('change', drawChart);

  document.querySelector('#edit-budget').addEventListener('click', () => {
    const value = prompt('Set your monthly expense budget (₹):', String(budget));

    if (value === null) return;

    const n = Number(value);

    if (!Number.isFinite(n) || n < 1) {
      toast('Enter a budget greater than ₹0');
      return;
    }

    budget = n;
    localStorage.setItem(BUDGET_KEY, String(budget));

    render();
    toast('Monthly budget updated');
  });

  document.querySelector('#clear-filters').addEventListener('click', () => {
    document.querySelector('#search-input').value = '';
    document.querySelector('#category-filter').value = 'all';

    renderTransactions();
  });

  document.querySelector('#export-csv').addEventListener('click', () => {
    if (!transactions.length) {
      toast('There are no transactions to export');
      return;
    }

    const rows = [
      ['Name', 'Type', 'Category', 'Date', 'Amount', 'Note'],
      ...transactions.map(t => [
        t.name, t.type, t.category, t.date, t.amount, t.note || ''
      ])
    ];

    const csv = rows
      .map(r => r.map(v =>
        '"' + String(v).replaceAll('"', '""') + '"'
      ).join(','))
      .join('\r\n');

    const a = document.createElement('a');

    a.href = URL.createObjectURL(
      new Blob(['\ufeff' + csv], {
        type: 'text/csv;charset=utf-8'
      })
    );

    a.download = 'smart-expense-transactions.csv';
    a.click();

    URL.revokeObjectURL(a.href);
    toast('CSV exported');
  });

  render();
})();