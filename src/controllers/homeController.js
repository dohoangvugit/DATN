const statisticModel = require('../models/statisticModel')

const homeController = {
    index (req, res){
        res.render('main')
    },

    async totalUsers(req, res){
        try {
            const { data: count, error } = await statisticModel.totalUser()

            if (error) {
                console.error('Lỗi lấy tổng số người dùng:', error)
                return res.status(500).json({ message: 'Không thể tải tổng số người dùng.' })
            }

            return res.json({ count })
        } catch (error) {
            console.error('Lỗi lấy tổng số người dùng:', error)
            return res.status(500).json({ message: 'Không thể tải tổng số người dùng.' })
        }
    },
}

module.exports = homeController
