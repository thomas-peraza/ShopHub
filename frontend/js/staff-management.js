
document.addEventListener('DOMContentLoaded', async function () {

    const filter = document.querySelector('.staff-filter-form');
    const form = document.querySelector('.staff-add-form');
    const tbody = document.querySelector('.staff-directory-table tbody');
    const note = document.querySelector('.staff-table-note');
    const formNote = document.querySelector('.staff-form-note');

    const searchButton = filter.querySelector('button');
    const saveButton = form.querySelector('.staff-save-button');

    const editDialog = document.getElementById('edit-staff-dialog');
    const editForm = document.getElementById('edit-staff-form');
    const editMessage = document.getElementById('edit-staff-message');

    let rows = [];
    let currentStaff = null;

    // Communicate with the PHP backend.
    async function request(method, body) {

        const options = {
            method,
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json'
            }
        };

        if (body) {
            options.headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(body);
        }

        const response = await fetch(
            'api/staff/manage.php',
            options
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Request failed.');
        }

        return data;
    }

    // Open the editing window.
    function openEdit(row) {

        editForm.elements.SID.value = row.SID;
        editForm.elements.Fname.value = row.Fname;
        editForm.elements.Lname.value = row.Lname;
        editForm.elements.Email.value = row.Email;
        editForm.elements.Role.value = row.Role;

        editMessage.textContent = '';

        editDialog.showModal();
    }

    // Close the editing window.
    document.getElementById('close-edit-staff')
        .addEventListener('click', () => {
            editDialog.close();
        });

    document.getElementById('cancel-edit-staff')
        .addEventListener('click', () => {
            editDialog.close();
        });

    // Delete a staff member.
    async function deleteStaff(row, button) {

        const confirmed = window.confirm(
            `Are you sure you want to delete ${row.Fname} ${row.Lname}?\n\n` +
            'This action cannot be undone.'
        );

        if (!confirmed) {
            return;
        }

        button.disabled = true;

        try {

            await request('DELETE', {
                SID: row.SID
            });

            await load();

            ShopHub.showMessage(
                note,
                'Staff member deleted successfully.',
                'success'
            );

        } catch (error) {

            ShopHub.showMessage(
                note,
                error.message,
                'error'
            );

        } finally {

            button.disabled = false;
        }
    }

    // Display staff records.
    function render() {

        const q = filter.elements.search.value
            .trim()
            .toLowerCase();

        const role = filter.elements.role.value;

        const visible = rows.filter(r =>
            (!role || r.Role === role) &&
            [
                r.SID,
                r.Fname,
                r.Lname,
                r.Email,
                `${r.Fname} ${r.Lname}`
            ].some(v =>
                String(v).toLowerCase().includes(q)
            )
        );

        tbody.replaceChildren();

        for (const r of visible) {

            const tr = tbody.insertRow();

            for (const value of [
                r.SID,
                r.Fname,
                r.Lname,
                r.Email,
                r.Role
            ]) {
                tr.insertCell().textContent = value;
            }

            // Create the Actions column.
            const actionCell = tr.insertCell();

            const actions = document.createElement('div');
            actions.className = 'staff-row-actions';

            // Edit button.
            const editButton = document.createElement('button');

            editButton.type = 'button';
            editButton.className = 'btn-icon-action';
            editButton.textContent = 'Edit';

            editButton.addEventListener('click', () => {
                openEdit(r);
            });

            // Delete button.
            const deleteButton = document.createElement('button');

            deleteButton.type = 'button';
            deleteButton.className = 'btn-icon-action';
            deleteButton.textContent = 'Delete';

            // Prevent deleting the current account.
            if (Number(r.SID) === Number(currentStaff.sid)) {

                deleteButton.disabled = true;
                deleteButton.title =
                    'You cannot delete your own account.';

            } else {

                deleteButton.addEventListener('click', () => {
                    deleteStaff(r, deleteButton);
                });
            }

            actions.append(editButton, deleteButton);
            actionCell.appendChild(actions);
        }

        if (!visible.length) {

            const cell = tbody.insertRow().insertCell();

            cell.colSpan = 6;
            cell.textContent = 'No matching staff members.';
        }

        note.textContent =
            `${visible.length} of ${rows.length} staff members shown.`;
    }

    // Retrieve staff and update summary cards.
    async function load() {

        rows = (await request('GET')).staff;

        const counts = [
            rows.length,
            rows.filter(r => r.Role === 'Manager').length,
            rows.filter(r => r.Role === 'Staff').length
        ];

        document.querySelectorAll('.staff-summary-card')
            .forEach((card, i) => {

                card.querySelector('strong').textContent =
                    counts[i];

                card.querySelector('small').textContent =
                    'Current database records';
            });

        render();
    }

    // Search and filter.
    filter.addEventListener('submit', e => {

        e.preventDefault();
        render();
    });

    filter.addEventListener('input', render);

    // Save edited staff information.
    editForm.addEventListener('submit', async e => {

        e.preventDefault();

        const editSaveButton =
            editForm.querySelector('button[type="submit"]');

        editSaveButton.disabled = true;

        try {

            const values =
                Object.fromEntries(new FormData(editForm));

            await request('PATCH', values);

            if (Number(values.SID) === Number(currentStaff.sid)) {

                currentStaff.fname = values.Fname;
                currentStaff.lname = values.Lname;
                currentStaff.email = values.Email;

                document.querySelectorAll('.staff-user-label')
                    .forEach(label => {
                        label.textContent =
                            `● ${values.Fname} ${values.Lname}`;
                    });
            }

            editDialog.close();

            await load();

            ShopHub.showMessage(
                note,
                'Staff information updated successfully.',
                'success'
            );

        } catch (error) {

            ShopHub.showMessage(
                editMessage,
                error.message,
                'error'
            );

        } finally {

            editSaveButton.disabled = false;
        }
    });

    // Add a new staff member.
    form.addEventListener('submit', async e => {

        e.preventDefault();

        saveButton.disabled = true;

        try {

            await request(
                'POST',
                Object.fromEntries(new FormData(form))
            );

            form.reset();

            ShopHub.showMessage(
                formNote,
                'Staff account created.',
                'success'
            );

            await load();

        } catch (error) {

            ShopHub.showMessage(
                formNote,
                error.message,
                'error'
            );

        } finally {

            saveButton.disabled = false;
        }
    });

    // Initialize the staff page.
    try {

        currentStaff = await ShopHub.initStaffPage();

        if (!currentStaff) {
            return;
        }

        if (currentStaff.role !== 'Manager') {

            throw new Error(
                'Only managers can manage staff accounts.'
            );
        }

        await load();

        searchButton.disabled = false;
        saveButton.disabled = false;

    } catch (error) {

        ShopHub.showMessage(
            note,
            error.message,
            'error'
        );
    }
});
