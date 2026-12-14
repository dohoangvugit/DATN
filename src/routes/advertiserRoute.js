const express = require('express')
const router = express.Router()

const authenticate = require('../middleware/authenticate')
const authorize = require('../middleware/authorize')
const advertiserController = require('../controllers/advertiserController')

router.post('/enable-advertiser', authenticate, advertiserController.enableAdvertiser)
router.post('/deposit', authenticate, authorize.advertiser, advertiserController.createDeposit)
router.post('/advertiser/tasks/estimate', authenticate, authorize.advertiser, advertiserController.estimateTask)
router.post('/advertiser/tasks', authenticate, authorize.advertiser, advertiserController.createTask)
router.post('/advertiser/tasks/:taskId/cancel', authenticate, authorize.advertiser, advertiserController.cancelTask)

router.get('/advertiser', authenticate, authorize.advertiser, advertiserController.renderAdvertiserDashboard )
router.get('/deposit', authenticate, authorize.advertiser, advertiserController.renderDeposit)
router.get('/advertiser/tasks', authenticate, authorize.advertiser, advertiserController.renderAdvertiserTasks)
router.get('/advertiser/tasks/create', authenticate, authorize.advertiser, advertiserController.renderAdvertiserTaskCreate)
router.get('/advertiser/history', authenticate, authorize.advertiser, advertiserController.renderAdvertiserHistory)

module.exports = router
