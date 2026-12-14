const advertiserModel = require('../models/advertiserModel')
const taskModel = require('../models/taskModel')
const verifyBlockchain = require('../helper/verifyBlockchain')
const { getAdBalance } = require('../models/getInforModel')

const advertiserController = {

    renderAdvertiserTasks: async (req, res) => {
        try {
            const { data: advertiser, error: advertiserError } = await advertiserModel.getUserByAuthId(req.user.id)
            if (advertiserError || !advertiser) {
                return res.status(404).render('advertiser-tasks', { error: 'Không tìm thấy thông tin người dùng' })
            }

            const { data: tasks, error: tasksError } = await taskModel.get()
            if (tasksError) {
                return res.status(500).render('advertiser-tasks', { error: 'Không thể tải danh sách nhiệm vụ' })
            }

            const advertiserTasks = tasks.filter((task) => task.created_by === advertiser.id)
            return res.render('advertiser-tasks', { tasks: advertiserTasks })
        } catch (error) {
            return res.status(500).render('advertiser-tasks', {
                error: 'Lỗi server'
            })
        }
    },

    renderAdvertiserTaskCreate: async (req, res) => {
        try {
            const { data: advertiser, error } = await advertiserModel.getUserByAuthId(req.user.id)
            if (error || !advertiser) {
                return res.status(404).render('advertiser-task-create', {
                    error: 'Không tìm thấy thông tin người dùng',
                    adBalance: 0
                })
            }

            return res.render('advertiser-task-create', {
                adBalance: Number(advertiser.ad_balance) || 0
            })
        } catch (error) {
            return res.status(500).render('advertiser-task-create', {
                error: 'Lỗi server',
                adBalance: 0
            })
        }
    },

    renderAdvertiserHistory: async (req, res) => {
        try {
            const { data: deposits, error } = await advertiserModel.getDepositHistory(req.user.id)
            if (error) {
                return res.status(500).render('advertiser-history')
            }

            return res.render('advertiser-history', { transactions: deposits })
        } catch (error) {
            return res.status(500).render('advertiser-history', { error: 'Lỗi server' })
        }
    },

    enableAdvertiser: async (req, res) => {
        try {
            const authId = req.user.id
            const { data, error } = await advertiserModel.getRoles(authId)

            if (error || !data) {
                return res.status(500).json({
                    message: 'Không thể tìm thấy vai trò người dùng',
                    error: error?.message
                })
            }

            if (!Array.isArray(data.roles)) {
                return res.status(500).json({
                    message: 'Dữ liệu roles của người dùng không hợp lệ'
                })
            }

            const roles = data.roles

            if (!roles.includes('Advertiser')) {
                const { error: updateError } = await advertiserModel.updateRoles(
                    authId,
                    [...roles, 'Advertiser']
                )

                if (updateError) {
                    return res.status(500).json({
                        message: 'Không thể cập nhật vai trò Advertiser',
                        error: updateError.message
                    })
                }
            }

            return res.status(200).json({
                message: 'Đã bật vai trò Advertiser',
                redirectUrl: '/advertiser'
            })
        } catch (error) {
            return res.status(500).json({
                message: 'Lỗi server',
                error: error.message
            })
        }
    },

    createDeposit: async (req, res) => {
        try {
            const { currency, tx_hash } = req.body
            const authId = req.user.id

            if (!currency || !tx_hash) {
                return res.status(400).json({ message: 'thiếu thông tin nạp tiền' })
            }

            if (currency !== 'POL') {
                return res.status(400).json({ message: 'Chỉ hỗ trợ nạp POL trên mạng Polygon' })
            }

            const { data: hashData, error: hashError } = await advertiserModel.findHash(tx_hash)
            if (hashError) {
                return res.status(400).json({ message: 'lỗi khi tìm kiếm hash' })
            }

            if (hashData) {
                return res.status(400).json({ message: 'Tx hash đã được sử dụng, vui lòng cung cấp đúng Tx hash bạn nạp' })
            }

            let verification
            try {
                verification = await verifyBlockchain({ tx_hash })
            } catch (error) {
                return res.status(400).json({ message: 'lỗi xác minh giao dịch trên blockchain', error: error.message })
            }

            const actualAmount = verification.actualAmount

            const { data, error } = await advertiserModel.createDeposit({
                user_uuid: authId,
                amount: actualAmount,
                currency,
                tx_hash
            })

            if (error) {
                return res.status(400).json({ message: 'nạp tiền thất bại' })
            }

            const { error: balanceError } = await advertiserModel.addAdBalance(authId, actualAmount)
            if (balanceError) {
                return res.status(500).json({ message: 'Lỗi khi cập nhật số dư quảng cáo' })
            }

            return res.status(200).json({ 
                message: 'nạp tiền thành công',
                actualAmount,
                currency,
                data
            })

        } catch (error) {
            return res.status(500).json({
                message: 'Lỗi server',
                error: error.message
            })
        }
    },

    renderAdvertiserDashboard: async (req, res) => {
        try {
            const authId = req.user.id
            const { data: dataAdBalance, error: errorAdBalance } = await getAdBalance(authId)

            if (errorAdBalance) {
                return res.status(400).json({
                    message: 'Lỗi lấy số dư',
                    error: errorAdBalance.message
                })
            }

            res.render('advertiser', {
                dataAdBalance
            })
        } catch (err) {
            // Xử lý lỗi render nếu cần
        }
    },

    renderDeposit: (req, res) => {
        res.render('deposit')
    },

    createTask: async (req, res) => {
        try {
            const authId = req.user.id
            const { title, description, url, reward, quantity, cooldown } = req.body

            if (!title || !url || !reward || !quantity || !cooldown) {
                return res.status(400).json({ message: 'Vui lòng điền đầy đủ thông tin nhiệm vụ!' })
            }

            const taskReward = Number(reward)
            const taskQuantity = Number(quantity)
            const taskCooldown = Number(cooldown)
            
            if (!Number.isFinite(taskReward) || taskReward <= 0 ||
                !Number.isFinite(taskQuantity) || taskQuantity <= 0 ||
                !Number.isInteger(taskQuantity) ||
                !Number.isFinite(taskCooldown) || taskCooldown < 5) {
                return res.status(400).json({ message: 'Phần thưởng và số lượng nhiệm vụ không hợp lệ!' })
            }

            const baseCost = taskReward * taskQuantity
            const platformFee = baseCost * 0.10
            const totalDeducted = baseCost + platformFee 

            const { data: advertiser, error: advErr } = await advertiserModel.getUserByAuthId(authId)
            if (advErr || !advertiser) {
                return res.status(404).json({ message: 'Không tìm thấy thông tin người dùng!' })
            }

            if (Number(advertiser.ad_balance) < totalDeducted) {
                return res.status(400).json({
                    message: `Số dư ví quảng cáo không đủ! Bạn cần ${totalDeducted} POL (gồm ${baseCost} + 10% phí), nhưng chỉ có ${advertiser.ad_balance} POL.`
                })
            }

            const newAdBalance = Number(advertiser.ad_balance) - totalDeducted
            const { error: updateAdvErr } = await advertiserModel.updateAdBalance(authId, newAdBalance)
            if (updateAdvErr) {
                return res.status(500).json({ message: 'Lỗi khi trừ số dư quảng cáo' })
            }

            const { data: newTask, error: taskErr } = await advertiserModel.createTask({
                title,
                description,
                url,
                reward: taskReward,
                quantity: taskQuantity,
                cooldown: taskCooldown,
                created_by: advertiser.id
            })

            if (taskErr) {
                await advertiserModel.updateAdBalance(authId, advertiser.ad_balance)
                return res.status(500).json({
                    message: 'Lỗi khi tạo nhiệm vụ, đã hoàn lại tiền vào ví',
                    error: taskErr.message
                })
            }

            return res.status(200).json({
                message: 'Tạo nhiệm vụ thành công!',
                totalDeducted,
                remaining_ad_balance: newAdBalance,
                task: newTask
            })

        } catch (error) {
            return res.status(500).json({
                message: 'Lỗi server',
                error: error.message
            })
        }
    },

    estimateTask: async (req, res) => {
        try {
            const { reward, quantity } = req.body

            const baseCost = reward * quantity
            const fee = baseCost * 0.20
            const totalCost = baseCost + fee

            const { data: advertiser, error } = await advertiserModel.getUserByAuthId(req.user.id)
            if (error || !advertiser) {
                return res.status(404).json({ message: 'Không tìm thấy thông tin người dùng!' })
            }

            const ad_balance = advertiser.ad_balance

            return res.status(200).json({
                baseCost,
                fee,
                totalCost,
                ad_balance,
                sufficientBalance: ad_balance >= totalCost
            })
        } catch (error) {
            return res.status(500).json({
                message: 'Lỗi server',
                error: error.message
            })
        }
    },

    cancelTask: async (req, res) => {
        try {
            const { taskId } = req.params
            const authId = req.user.id
            const { data: advertiser, error: advertiserError } = await advertiserModel.getUserByAuthId(authId)

            if (advertiserError || !advertiser) {
                return res.status(404).json({ message: 'Không tìm thấy thông tin người dùng!' })
            }

            const { data: task, error: taskError } = await advertiserModel.getTaskById(taskId)
            if (taskError || !task) {
                return res.status(404).json({ message: 'Không tìm thấy nhiệm vụ!' })
            }

            if (task.created_by !== advertiser.id) {
                return res.status(403).json({ message: 'Bạn không có quyền hủy nhiệm vụ này!' })
            }

            const quantity = task.quantity
            const reward = task.reward

            if (quantity <= 0 || reward < 0) {
                return res.status(400).json({ message: 'Nhiệm vụ không còn lượt để hoàn tiền!' })
            }

            const refund = quantity * reward
            const { data: cancelledTask, error: cancelError } = await advertiserModel.cancelTask(taskId, task.quantity)

            if (cancelError) {
                return res.status(500).json({
                    message: 'Không thể hủy nhiệm vụ',
                    error: cancelError.message
                })
            }

            if (!cancelledTask) {
                return res.status(409).json({
                    message: 'Số lượt nhiệm vụ vừa thay đổi, vui lòng thử lại'
                })
            }

            const { error: balanceError } = await advertiserModel.addAdBalance(authId, refund)
            if (balanceError) {
                const { error: restoreError } = await advertiserModel.restoreTaskQuantity(taskId, task.quantity)
                return res.status(500).json({
                    message: 'Không thể hoàn tiền quảng cáo',
                    error: balanceError.message,
                    restoreError: restoreError?.message
                })
            }

            return res.status(200).json({
                message: 'Hủy nhiệm vụ thành công',
                refund,
                quantity
            })
        } catch (error) {
            return res.status(500).json({
                message: 'Lỗi server',
                error: error.message
            })
        }
    }
}

module.exports = advertiserController