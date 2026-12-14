document.querySelectorAll('a[href="/logout"], button[data-logout]').forEach(element => {
    element.addEventListener('click', async event => {
        event.preventDefault()

        try {
            const response = await fetch('/logout', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                }
            })

            if (response.redirected) {
                window.location.href = response.url
            } else if (!response.ok) {
                const result = await response.json().catch(() => null)
                throw new Error(result?.message || 'Đăng xuất thất bại')
            } else {
                window.location.href = '/login'
            }
        } catch (error) {
            console.error('Lỗi đăng xuất:', error)
        }
    })
})