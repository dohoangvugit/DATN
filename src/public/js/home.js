document.addEventListener('DOMContentLoaded', async () => {
    const totalUserCount = document.getElementById('total-user-count')
    if (!totalUserCount) return

    try {
        const response = await fetch('/total-users')
        if (!response.ok) {
            throw new Error(`Lỗi tải tổng số người dùng: HTTP ${response.status}`)
        }

        const { count } = await response.json()
        totalUserCount.textContent = count
    } catch (error) {
        console.error('Không thể tải tổng số người dùng:', error)
    }
})
