const message = document.getElementById('manager-message')

function showMessage(text, isError = false) {
    message.textContent = text
    message.classList.remove('d-none', 'alert-success', 'alert-danger')
    message.classList.add(isError ? 'alert-danger' : 'alert-success')
}

document.querySelectorAll('[data-delete-task]').forEach(button => {
    button.addEventListener('click', async () => {
        const taskId = button.dataset.deleteTask
        const taskTitle = button.dataset.taskTitle

        if (!window.confirm(`Bạn có chắc muốn xóa task "${taskTitle}"?`)) {
            return
        }

        try {
            const response = await fetch(`/manager/tasks/${taskId}`, {
                method: 'DELETE'
            })
            const result = await response.json()

            if (!response.ok) {
                throw new Error(result.message || 'Xóa task thất bại')
            }

            window.location.reload()
        } catch (error) {
            showMessage(error.message, true)
        }
    })
})
